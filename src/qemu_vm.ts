import * as fs from 'fs'
import * as architecture from './architecture'
import {ExecExecutor, Executor, getOrDefaultOrThrow} from './utility'
import {Clock, SystemClock} from './clock'
import * as vm from './vm'
import {Input} from './action/input'
import {DiskFullWatcherProcess} from './disk_full/watcher_process'

export abstract class Vm extends vm.Vm {
  static readonly sshPort = 2847

  private readonly diskFullWatcher: DiskFullWatcherProcess

  constructor(
    hypervisorDirectory: fs.PathLike,
    resourcesDirectory: fs.PathLike,
    arch: architecture.Architecture,
    input: Input,
    configuration: vm.Configuration,
    executor: Executor = new ExecExecutor(),
    clock: Clock = new SystemClock(),
    diskFullWatcher: DiskFullWatcherProcess = new DiskFullWatcherProcess()
  ) {
    super(
      hypervisorDirectory,
      resourcesDirectory,
      'qemu',
      arch,
      input,
      configuration,
      executor,
      clock
    )
    this.diskFullWatcher = diskFullWatcher
  }

  override async run(): Promise<void> {
    await this.diskFullWatcher.start(this.configuration.diskImage.toString())
    await super.run()
  }

  protected override async getIpAddress(): Promise<string> {
    return 'localhost'
  }

  override get command(): string[] {
    const accelerators = this.accelerators.join(':')

    // prettier-ignore
    return [
      this.hypervisorPath.toString(),
      '-daemonize',
      '-machine', `type=${this.machineType},accel=${accelerators}`,
      '-cpu', this.cpuFlagValue,
      '-smp', this.smp,
      '-m', this.memory,

      ...this.networkFlags,

      '-display', 'none',
      '-monitor', 'none',
      ...this.diskFullWatcher.qemuFlags,
      '-serial', `file:${vm.Vm.logFile}`,
      // '-nographic',

      ...this.bootFlags,
      ...this.firmwareFlags,
      ...this.hardDriverFlags,
      ...this.extraFlags
    ]
  }

  protected get machineType(): string {
    return this.configuration.machineType
  }

  protected get networkFlags(): string[] {
    // prettier-ignore
    return [
      '-device', `${this.netDevive},netdev=user.0,addr=0x03`,
      '-netdev', this.netdev
    ]
  }

  // Flags that don't belong to any of the groups above. Nothing needs them by
  // default.
  protected get extraFlags(): string[] {
    return []
  }

  protected abstract get hardDriverFlags(): string[]

  protected get bootFlags(): string[] {
    return ['-boot', 'strict=off']
  }

  protected get memory(): string {
    return this.configuration.memory
  }

  protected get smp(): string {
    return this.configuration.cpuCount.toString()
  }

  protected get defaultHardDriveFlags(): string[] {
    // prettier-ignore
    return [
      '-device', 'virtio-scsi-pci',

      '-device', 'scsi-hd,drive=drive0,bootindex=0',
      '-drive', `if=none,file=${this.configuration.diskImage},id=drive0,cache=unsafe,discard=ignore,format=raw`,

      '-device', 'scsi-hd,drive=drive1,bootindex=1',
      '-drive', `if=none,file=${this.configuration.resourcesDiskImage},id=drive1,cache=unsafe,discard=ignore,format=raw`,
    ]
  }

  protected get netDevive(): string {
    return 'virtio-net'
  }

  protected get ipv6(): string {
    return ''
  }

  protected get cpuidFlags(): string[] {
    return []
  }

  protected get firmwareFlags(): string[] {
    return ['-bios', this.configuration.firmware!.toString()]
  }

  protected get accelerators(): string[] {
    return ['hvf', 'kvm', 'tcg']
  }

  protected get netdev(): string {
    return ['user', 'id=user.0', ...this.hostForwards, this.ipv6]
      .filter(e => e !== '')
      .join(',')
  }

  protected get hostForwards(): string[] {
    return [forwardFromLoopback(this.configuration.ssHostPort, 22)]
  }

  private get cpuFlagValue(): string {
    return [
      this.configuration.cpu,
      ...this.architecture.maskedCpuFeatures,
      ...this.cpuidFlags
    ].join(',')
  }
}

// Bound to the loopback address. An empty host address would make QEMU listen
// on every interface, which exposes the guest's services to anything that can
// reach the runner. The action connects to localhost.
export function forwardFromLoopback(
  hostPort: number,
  guestPort: number
): string {
  return `hostfwd=tcp:127.0.0.1:${hostPort}-:${guestPort}`
}

export function resolve<T>(implementation: Record<string, T>): T {
  return getOrDefaultOrThrow(implementation, 'qemu')
}
