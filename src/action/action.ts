import * as fs from 'fs'
import * as path from 'path'
import * as process from 'process'

import * as cache from '@actions/tool-cache'
import * as core from '@actions/core'
import * as exec from '@actions/exec'

import {Architecture} from '../architecture'
import * as architecture_factory from '../architectures/factory'
import * as hostModule from '../host'
import {HostCpu} from '../host_cpu'
import * as os from '../operating_system'
import * as os_factory from '../operating_systems/factory'
import ResourceDisk from '../resource_disk'
import * as vmModule from '../vm'
import {
  DefaultVmFileSystemSynchronizer,
  commandToShellString
} from '../vm_file_system_synchronizer'
import {RunnerDiskFullRecord} from '../disk_full/runner_disk_full_record'
import {fullDiskExitTrap} from '../disk_full/full_disk_exit_trap'
import * as input from './input'
import * as shell from './shell'
import {Timings} from '../timings'
import * as utility from '../utility'

import {execSync} from 'child_process'

export class Action {
  readonly timings = new Timings()
  readonly tempPath: string
  readonly host: hostModule.Host
  readonly operatingSystem: os.OperatingSystem
  readonly inputHashPath = '/tmp/cross-platform-actions-input-hash'
  readonly input = new input.Input()
  readonly runnerDiskFullRecord: RunnerDiskFullRecord

  private readonly cpaHost: string
  private readonly resourceDisk: ResourceDisk
  private readonly sshDirectory: string
  private readonly privateSshKey: fs.PathLike
  private readonly publicSshKey: fs.PathLike
  private readonly privateSshKeyName = 'id_ed25519'
  private readonly targetDiskName = 'disk.raw'

  constructor(runnerDiskFullRecord = new RunnerDiskFullRecord()) {
    this.runnerDiskFullRecord = runnerDiskFullRecord
    this.cpaHost = vmModule.Vm.cpaHost
    this.host = hostModule.Host.create()
    this.tempPath = fs.mkdtempSync('/tmp/resources')
    const arch = architecture_factory.create(
      this.input.architecture,
      this.host,
      this.input.operatingSystem,
      this.input.hypervisor
    )

    this.operatingSystem = this.createOperatingSystem(arch)
    this.resourceDisk = ResourceDisk.for(this)

    this.sshDirectory = path.join(this.getHomeDirectory(), '.ssh')
    this.privateSshKey = path.join(this.tempPath, this.privateSshKeyName)
    this.publicSshKey = `${this.privateSshKey}.pub`
  }

  async run(): Promise<void> {
    try {
      await this.runInVm()
    } catch (error: unknown) {
      throw this.runnerDiskFullRecord.errorToReport(error)
    }
  }

  private async runInVm(): Promise<void> {
    core.startGroup('Setting up VM')
    core.debug('Running action')
    core.info(`Host CPU: ${new HostCpu()}`)
    // The phases below are all no-ops when the VM is already running, so
    // there's nothing worth reporting for those invocations.
    const isInitialRun = !vmModule.Vm.isRunning
    // Before anything is downloaded, so an unsupported variant costs a second
    // rather than the image it would have booted.
    this.operatingSystem.validateVariant(this.input.variant)
    const runPreparer = this.createRunPreparer()
    runPreparer.createInputHash()
    runPreparer.validateInputHash()

    const [diskImagePath, hypervisorArchivePath, resourcesArchivePath] =
      await this.timings.measure('download', async () =>
        Promise.all([...runPreparer.download(), runPreparer.setupSSHKey()])
      )

    const [firmwareDirectory, resourcesDirectory] = await this.timings.measure(
      'unarchive',
      async () =>
        Promise.all(
          runPreparer.unarchive(hypervisorArchivePath, resourcesArchivePath)
        )
    )

    const hypervisorDirectory = path.join(
      firmwareDirectory,
      this.operatingSystem.hypervisor.binaryDirectory
    )
    const excludes = [
      resourcesArchivePath,
      resourcesDirectory,
      hypervisorArchivePath,
      hypervisorDirectory,
      firmwareDirectory,
      diskImagePath
    ].map(p => p.slice(this.homeDirectory.length + 1))

    // Before the VM is created, not after: unpacking the bundle is what puts
    // the disk and, where there is one, the kernel where the VM expects them,
    // and a VM that boots a kernel directly is handed one at construction.
    await this.timings.measure('prepare disk', async () =>
      runPreparer.prepareDisk(diskImagePath, resourcesDirectory)
    )

    const vm = this.creareVm(
      hypervisorDirectory,
      firmwareDirectory,
      resourcesDirectory,
      {
        memory: this.input.memory,
        cpuCount: this.input.cpuCount
      }
    )

    const implementation = this.getImplementation(vm)
    await this.timings.measure('init', async () => implementation.init())
    try {
      await this.timings.measure('start hypervisor', async () =>
        implementation.run()
      )
      implementation.configSSH(vm.ipAddress)
      await this.timings.measure('wait for ssh', async () =>
        implementation.wait(this.operatingSystem.sshReadyTimeout)
      )
      await this.timings.measure('work directory', async () =>
        implementation.setupWorkDirectory(vm.homeDirectory, vm.workDirectory)
      )
      const syncExcludes = [
        this.targetDiskName,
        this.resourceDisk.diskPath,
        ...excludes
      ]
      await this.timings.measure('synchronize files', async () =>
        vm.synchronizePaths(...syncExcludes)
      )
      implementation.setupCustomShell(syncExcludes)
      core.info('VM is ready')
      if (isInitialRun) this.timings.report('VM setup timings')
      try {
        core.endGroup()
        await this.runCommand(vm)
      } finally {
        if (this.input.shutdownVm) {
          core.startGroup('Tearing down VM')
        }
        await vm.synchronizeBack()
      }
    } finally {
      try {
        if (this.input.shutdownVm) {
          await vm.terminate()
        }
      } finally {
        if (this.input.shutdownVm) {
          core.endGroup()
        }
      }
    }
  }

  async downloadDiskImage(): Promise<string> {
    const imageURL =
      this.input.imageURL !== ''
        ? this.input.imageURL
        : this.operatingSystem.virtualMachineImageUrl
    core.info(`Downloading disk image: ${imageURL}`)
    const result = await this.timings.measure(
      'disk image',
      async () => cache.downloadTool(imageURL),
      {nested: true}
    )
    core.info(`Downloaded file: ${result}`)

    return result
  }

  async download(type: string, url: string): Promise<string> {
    core.info(`Downloading ${type}: ${url}`)
    const result = await this.timings.measure(
      type,
      async () => cache.downloadTool(url),
      {nested: true}
    )
    core.info(`Downloaded file: ${result}`)

    return result
  }

  creareVm(
    hypervisorDirectory: string,
    firmwareDirectory: string,
    resourcesDirectory: string,
    config: os.ExternalVmConfiguration
  ): vmModule.Vm {
    return this.operatingSystem.createVirtualMachine(
      hypervisorDirectory,
      resourcesDirectory,
      firmwareDirectory,
      this.input,
      {
        ...config,
        diskImage: path.join(resourcesDirectory, this.targetDiskName),
        resourcesDiskImage: this.resourceDisk.diskPath
      }
    )
  }

  async unarchive(type: string, archivePath: string): Promise<string> {
    core.info(`Unarchiving ${type}: ${archivePath}`)
    return await this.timings.measure(
      type,
      async () => cache.extractTar(archivePath, undefined, '-x'),
      {nested: true}
    )
  }

  async unarchiveHypervisor(archivePath: string): Promise<string> {
    const hypervisorDirectory = await this.unarchive('hypervisor', archivePath)
    return path.join(hypervisorDirectory)
  }

  private get customSendEnv(): string {
    const env = this.input.environmentVariables
    return env ? `SendEnv ${env}` : ''
  }

  // A platform whose images accept a credential-less login needs no key -- but
  // only for the images this action publishes. An image supplied through
  // `image_url` may well have been built from a release that expects the key on
  // the resources disk, and there is no way to tell from the outside, so it
  // keeps getting one.
  get requiresSshKey(): boolean {
    return this.operatingSystem.requiresSshKey || this.input.imageURL !== ''
  }

  private async setupSSHKey(): Promise<void> {
    if (!this.requiresSshKey) return

    await this.timings.measure('ssh key', async () => this.createSSHKey(), {
      nested: true
    })
  }

  private async createSSHKey(): Promise<void> {
    const mountPath = this.resourceDisk.create()
    await exec.exec('ssh-keygen', [
      '-t',
      'ed25519',
      '-f',
      this.privateSshKey.toString(),
      '-q',
      '-N',
      ''
    ])
    fs.copyFileSync(this.publicSshKey, path.join(await mountPath, 'keys'))
    this.resourceDisk.unmount()
  }

  private get homeDirectory(): string {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const workDirectory = process.env['GITHUB_WORKSPACE']!
    const components = workDirectory.split(path.sep).slice(0, -2)
    return path.join('/', ...components)
  }

  private async runCommand(vm: vmModule.Vm): Promise<void> {
    if (this.input.run === '') return

    utility.group('Running command', () => core.info(this.input.run))

    const sh =
      this.input.shell === shell.Shell.default
        ? '$SHELL'
        : shell.toString(this.input.shell)
    await vm.execute2(
      ['sh', '-c', `'cd "${vm.workDirectory}" && exec "${sh}" -e'`],
      Buffer.from(this.input.run)
    )
  }

  private getHomeDirectory(): string {
    const homeDirectory = process.env['HOME']

    if (homeDirectory === undefined)
      throw Error('Failed to get the home direcory')

    return homeDirectory
  }

  private createOperatingSystem(arch: Architecture): os.OperatingSystem {
    return os_factory.Factory.for(this.input.operatingSystem, arch).create(
      this.input.version,
      this.input.hypervisor
    )
  }

  private getImplementation(vm: vmModule.Vm): Implementation {
    const cls = implementationFor({isRunning: vmModule.Vm.isRunning})
    core.debug(`Using action implementation: ${cls.name}`)
    return new cls(this, vm, this.homeDirectory)
  }

  private createRunPreparer(): RunPreparer {
    const cls = runPreparerFor({isRunning: vmModule.Vm.isRunning})
    core.debug(`Using run preparer: ${cls.name}`)
    return new cls(this, this.operatingSystem)
  }
}

function implementationFor({
  isRunning
}: {
  isRunning: boolean
}): utility.Class<Implementation> {
  return isRunning ? LiveImplementation : InitialImplementation
}

function runPreparerFor({
  isRunning
}: {
  isRunning: boolean
}): utility.Class<RunPreparer> {
  return isRunning ? LiveRunPreparer : InitialRunPreparer
}

interface RunPreparer {
  createInputHash(): void
  validateInputHash(): void
  download(): [Promise<string>, Promise<string>, Promise<string>]
  setupSSHKey(): Promise<void>
  unarchive(
    hypervisorArchivePath: string,
    resourcesArchivePath: string
  ): [Promise<string>, Promise<string>]
  prepareDisk(diskImagePath: string, resourcesDirectory: string): Promise<void>
}

// Used when the VM is not running
class InitialRunPreparer implements RunPreparer {
  private readonly action: Action
  private readonly operatingSystem: os.OperatingSystem

  constructor(action: Action, operatingSystem: os.OperatingSystem) {
    this.action = action
    this.operatingSystem = operatingSystem
  }

  createInputHash(): void {
    const hash = this.action['input'].toHash()
    core.debug(`Input hash: ${hash}`)
    fs.writeFileSync(this.action.inputHashPath, hash)
  }

  validateInputHash(): void {
    // noop
  }

  download(): [Promise<string>, Promise<string>, Promise<string>] {
    return [
      this.action.downloadDiskImage(),
      this.action.download('hypervisor', this.operatingSystem.hypervisorUrl),
      this.action.download('resources', this.operatingSystem.resourcesUrl)
    ]
  }

  async setupSSHKey(): Promise<void> {
    await this.action['setupSSHKey']()
  }

  unarchive(
    hypervisorArchivePath: string,
    resourcesArchivePath: string
  ): [Promise<string>, Promise<string>] {
    return [
      this.action.unarchiveHypervisor(hypervisorArchivePath),
      this.action.unarchive('resources', resourcesArchivePath)
    ]
  }

  async prepareDisk(
    diskImagePath: string,
    resourcesDirectory: string
  ): Promise<void> {
    await this.action.operatingSystem.prepareDisk(
      diskImagePath,
      this.action['targetDiskName'],
      resourcesDirectory
    )
  }
}

// Used when the VM is already running
class LiveRunPreparer implements RunPreparer {
  private readonly action: Action

  constructor(action: Action) {
    this.action = action
  }

  createInputHash(): void {
    // noop
  }

  validateInputHash(): void {
    const hash = this.action.input.toHash()
    core.debug(`Input hash: ${hash}`)
    const initialHash = fs.readFileSync(this.action.inputHashPath, 'utf8')

    if (hash !== initialHash)
      throw Error("The inputs don't match the initial invocation of the action")
  }

  download(): [Promise<string>, Promise<string>, Promise<string>] {
    return [Promise.resolve(''), Promise.resolve(''), Promise.resolve('')]
  }

  async setupSSHKey(): Promise<void> {
    // noop
  }

  unarchive(): [Promise<string>, Promise<string>] {
    return [Promise.resolve(''), Promise.resolve('')]
  }

  async prepareDisk(
    _diskImagePath: string, // eslint-disable-line @typescript-eslint/no-unused-vars
    _resourcesDirectory: string // eslint-disable-line @typescript-eslint/no-unused-vars
  ): Promise<void> {
    // noop
  }
}

interface Implementation {
  init(): Promise<void>
  run(): Promise<void>
  wait(timeout: number): Promise<void>

  setupWorkDirectory(
    homeDirectory: string,
    workDirectory: string
  ): Promise<void>

  configSSH(ipAddress: string): void
  setupCustomShell(syncExcludes: string[]): void
}

class LiveImplementation implements Implementation {
  async init(): Promise<void> {
    // noop
  }

  async run(): Promise<void> {
    // noop
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async wait(_timeout: number): Promise<void> {
    // noop
  }

  async setupWorkDirectory(
    _homeDirectory: string, // eslint-disable-line @typescript-eslint/no-unused-vars
    _workDirectory: string // eslint-disable-line @typescript-eslint/no-unused-vars
  ): Promise<void> {
    // noop
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  configSSH(_ipAddress: string): void {
    // noop
  }

  setupCustomShell(
    _syncExcludes: string[] // eslint-disable-line @typescript-eslint/no-unused-vars
  ): void {
    // noop
  }
}

class InitialImplementation implements Implementation {
  private readonly action: Action
  private readonly vm: vmModule.Vm

  constructor(
    action: Action,
    vm: vmModule.Vm,
    _homeDirectory: string // eslint-disable-line @typescript-eslint/no-unused-vars
  ) {
    this.action = action
    this.vm = vm
  }

  async init(): Promise<void> {
    await this.vm.init()
  }

  async run(): Promise<void> {
    await this.vm.run()
  }

  async wait(timeout: number): Promise<void> {
    await this.vm.wait(timeout)
  }

  async setupWorkDirectory(
    homeDirectory: string,
    workDirectory: string
  ): Promise<void> {
    await this.vm.setupWorkDirectory(homeDirectory, workDirectory)
  }

  configSSH(ipAddress: string): void {
    core.debug('Configuring SSH')

    this.createSSHConfig()
    if (this.action.requiresSshKey) this.setupAuthorizedKeys()
    this.setupHostname(ipAddress)
  }

  setupCustomShell(syncExcludes: string[]): void {
    const cpaShellDirectory = fs.mkdtempSync('/tmp/cpa-shell-')
    const cpaShellPath = path.join(cpaShellDirectory, 'cpa.sh')

    const sh =
      this.action.input.shell === shell.Shell.default
        ? '\\$SHELL'
        : shell.toString(this.action.input.shell)

    const sshTarget = `${this.vm.user}@${vmModule.Vm.cpaHost}`
    const workDir = escapeForSh(this.vm.workDirectory)
    const rebootCommand = this.operatingSystem.rebootCommand
    const consoleLog = vmModule.Vm.logFile
    const crashPattern = this.operatingSystem.consoleCrashPattern

    const synchronizer = new DefaultVmFileSystemSynchronizer({
      input: this.action.input,
      user: this.vm.user,
      guestHomeDirectory: this.vm.homeDirectory,
      hostHomeDirectory: this.vm.hostHomeDirectory
    })
    const toVm = commandToShellString(
      synchronizer.synchronizePathsCommand(...syncExcludes)
    )
    const toRunner = commandToShellString(synchronizer.synchronizeBackCommand())
    const rebootGuard = this.operatingSystem.supportsReboot
      ? ''
      : '  echo "Rebooting the VM is not supported for this VM" >&2\n  exit 1\n'

    const postSyncToVm = this.vm.postSyncToVmCommand
    const postSyncToVmLine = postSyncToVm
      ? `ssh -t ${sshTarget} ${escapeForSh(postSyncToVm)}`
      : ''

    const script = `#!/usr/bin/env sh
set -eu

${fullDiskExitTrap(this.action.runnerDiskFullRecord)}

# Extra environment variables to forward to the VM, populated by the
# --environment-variables flag. Variables declared via the action's
# "environment_variables" input are forwarded automatically through the SSH
# config (SendEnv) and don't need to be listed here.
env_var_names=""

usage() {
  cat >&2 <<'EOF'
Usage:
  cpa.sh FILE [POST_FLAGS]          Run FILE inside the VM (used as the custom shell)
  cpa.sh --sync-files [DIRECTION]   Synchronize files between the runner and the VM
                                    (both [default], none, runner-to-vm, vm-to-runner)
  cpa.sh --reboot                   Reboot the VM and wait until it's reachable again

When FILE is given, files are synchronized automatically: runner-to-vm before
the file is executed, and vm-to-runner after. Pass --sync-files DIRECTION as a
POST_FLAG to change this (use 'none' to skip syncing entirely). --reboot can
also be used as a POST_FLAG to reboot after the file has run.

Pass --environment-variables NAME1 NAME2 ... as a POST_FLAG to forward
additional environment variables to the VM (in addition to those configured via
the action's "environment_variables" input). List the names separated by spaces
and do not quote them. The named variables are read from the current
environment when the file runs.
EOF
  exit 2
}

sync_to_vm() {
  ${toVm}
  ${postSyncToVmLine}
}

sync_to_runner() {
  ${toRunner}
}

do_sync() {
  direction="\${1:-both}"
  case "$direction" in
    both)
      sync_to_vm
      sync_to_runner
      ;;
    none)
      echo "Sync skipped."
      return 0
      ;;
    runner-to-vm)
      sync_to_vm
      ;;
    vm-to-runner)
      sync_to_runner
      ;;
    *)
      echo "Invalid sync direction: $direction" >&2
      echo "Valid values are: both, none, runner-to-vm, vm-to-runner" >&2
      exit 1
      ;;
  esac
  echo "Sync complete."
}

# Succeeds when the guest has announced a kernel crash on its serial console
# since the byte offset given as $1. The console log is written by the
# hypervisor, which runs as root, so reading it requires sudo.
guest_crashed() {
  sudo tail -c "+$(($1 + 1))" '${consoleLog}' 2>/dev/null |
    grep -qE '${crashPattern}'
}

do_reboot() {
${rebootGuard}  # Only console output produced from here on describes this reboot. Anything
  # before it belongs to a boot the VM already recovered from.
  console_log_offset=$(sudo wc -c '${consoleLog}' 2>/dev/null | awk '{print $1; exit}')
  : "\${console_log_offset:=0}"

  echo "Rebooting VM..."
  # Bound the session. A guest that dies while rebooting never closes the
  # connection, and SSH would then block for the full TCP retransmission time.
  # ConnectTimeout doesn't help, it only covers establishing the connection.
  ssh -t -o ServerAliveInterval=5 -o ServerAliveCountMax=3 ${sshTarget} '${rebootCommand}' || true

  echo "Waiting for VM to come back up..."
  deadline=$(($(date +%s) + 240))
  consecutive=0
  while [ "$consecutive" -lt 3 ]; do
    if ssh -t -o ConnectTimeout=2 ${sshTarget} true 2>/dev/null; then
      consecutive=$((consecutive + 1))
    else
      consecutive=0
      if guest_crashed "$console_log_offset"; then
        echo "The guest kernel crashed while rebooting, it will not come back up." >&2
        echo "The console log of the VM is printed by the post job step." >&2
        exit 1
      fi
      if [ "$(date +%s)" -ge "$deadline" ]; then
        echo "Timed out waiting for VM to come back up after 240s" >&2
        exit 1
      fi
    fi
    sleep 1
  done
  echo "VM is ready."
}

run_file_in_vm() {
  send_env_opts=""
  for name in $env_var_names; do
    send_env_opts="$send_env_opts -o SendEnv=$name"
  done
  ssh -t $send_env_opts ${sshTarget} "mkdir -p '${workDir}' && cd '${workDir}' && exec "${sh}" -e" < "$1"
}

if [ $# -eq 0 ]; then
  usage
fi

run_file=""
case "$1" in
  --*) ;;
  *)
    run_file="$1"
    shift
    ;;
esac

if [ -z "$run_file" ]; then
  # Standalone mode: each flag is a discrete operation, applied in order.
  while [ $# -gt 0 ]; do
    case "$1" in
      --reboot)
        do_reboot
        shift
        ;;
      --sync-files)
        shift
        case "\${1-}" in
          --*|"")
            do_sync ""
            ;;
          *)
            do_sync "$1"
            shift
            ;;
        esac
        ;;
      *)
        echo "Unknown argument: $1" >&2
        usage
        ;;
    esac
  done
else
  # File mode: --sync-files DIRECTION wraps the file run (default both),
  # --reboot runs after the post-sync.
  sync_dir="both"
  reboot_after=false
  while [ $# -gt 0 ]; do
    case "$1" in
      --reboot)
        reboot_after=true
        shift
        ;;
      --sync-files)
        shift
        case "\${1-}" in
          --*|"")
            sync_dir="both"
            ;;
          *)
            sync_dir="$1"
            shift
            ;;
        esac
        ;;
      --environment-variables)
        shift
        consumed=false
        while [ $# -gt 0 ]; do
          case "$1" in
            --*)
              break
              ;;
            *)
              if [ -n "$1" ]; then
                env_var_names="$env_var_names $1"
                consumed=true
              fi
              shift
              ;;
          esac
        done
        if [ "$consumed" = false ]; then
          echo "Missing argument for --environment-variables" >&2
          usage
        fi
        ;;
      *)
        echo "Unknown argument: $1" >&2
        usage
        ;;
    esac
  done

  case "$sync_dir" in
    both|none|runner-to-vm|vm-to-runner) ;;
    *)
      echo "Invalid sync direction: $sync_dir" >&2
      echo "Valid values are: both, none, runner-to-vm, vm-to-runner" >&2
      exit 1
      ;;
  esac

  case "$sync_dir" in
    both|runner-to-vm) sync_to_vm ;;
  esac

  run_file_in_vm "$run_file"

  case "$sync_dir" in
    both|vm-to-runner) sync_to_runner ;;
  esac

  if [ "$reboot_after" = true ]; then
    do_reboot
  fi
fi
`

    fs.writeFileSync(cpaShellPath, script, {mode: 0o755})
    core.debug(`Custom shell created at: ${cpaShellPath}`)

    core.addPath(cpaShellDirectory)
  }

  private createSSHConfig(): void {
    if (!fs.existsSync(this.sshDirectory))
      fs.mkdirSync(this.sshDirectory, {recursive: true, mode: 0o700})

    // The images that don't use a generated key (NetBSD VAX) give the user an
    // empty password instead, which sshd's keyboard-interactive method accepts
    // without sending a prompt. That needs no configuration of its own: the
    // key is simply never offered, since IdentityFile then names a file that
    // was never generated, and PasswordAuthentication doesn't cover
    // keyboard-interactive.
    const lines = [
      `Host ${this.cpaHost}`,
      'StrictHostKeyChecking=accept-new',
      `Port ${this.operatingSystem.ssHostPort}`,
      `IdentityFile ${this.privateSshKey}`,
      'PasswordAuthentication no',
      'SendEnv CI GITHUB_*',
      this.customSendEnv,
      // Bounds how long a single SSH connection attempt can block. The
      // remaining budget also covers the exchange of the identification
      // strings, which is where a connection to a VM that failed to boot
      // hangs, because QEMU's user mode networking accepts the forwarded
      // connection before the guest does.
      'ConnectTimeout 10'
    ].join('\n')

    const configPath = path.join(this.sshDirectory, 'config')
    const prefix =
      fs.existsSync(configPath) && fs.statSync(configPath).size > 0 ? '\n' : ''

    fs.appendFileSync(configPath, `${prefix}${lines}\n`)
  }

  private setupAuthorizedKeys(): void {
    const authorizedKeysPath = path.join(this.sshDirectory, 'authorized_keys')
    const publicKeyContent = fs.readFileSync(this.publicSshKey)
    fs.appendFileSync(authorizedKeysPath, publicKeyContent)
  }

  private get publicSshKey(): fs.PathLike {
    return this.action['publicSshKey']
  }

  private get sshDirectory(): string {
    return this.action['sshDirectory']
  }

  private get cpaHost(): string {
    return this.action['cpaHost']
  }

  private get operatingSystem(): os.OperatingSystem {
    return this.action['operatingSystem']
  }

  private get privateSshKey(): fs.PathLike {
    return this.action['privateSshKey']
  }

  private get customSendEnv(): string {
    return this.action['customSendEnv']
  }

  private setupHostname(ipAddress: string): void {
    if (ipAddress === 'localhost') ipAddress = '127.0.0.1'

    execSync(
      `sudo bash -c 'printf "${ipAddress} ${this.cpaHost}\n" >> /etc/hosts'`
    )
  }
}

function escapeForSh(value: string): string {
  return `'${value.split("'").join("'\\''")}'`
}
