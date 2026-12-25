import {Vm} from '../../../src/operating_systems/haiku/qemu_vm'
import * as arch from '../../../src/architectures/factory'
import * as archKind from '../../../src/architectures/kind'
import {Host} from '../../../src/host'
import * as os from '../../../src/operating_systems/kind'
import '../../../src/operating_systems/haiku/haiku'
import {Input} from '../../../src/action/input'
import {Shell} from '../../../src/action/shell'
import {Executor} from '../../../src/utility'

describe('Haiku QemuVm', () => {
  let memory = '5G'
  let cpuCount = 10
  let ssHostPort = 1234

  let host = Host.create('linux')
  let osKind = os.Kind.for('haiku')
  let architecture = arch.create(
    archKind.Kind.x86_64,
    host,
    osKind,
    host.hypervisor
  )
  let input = new Input(host)
  let config = {
    memory: memory,
    cpuCount: cpuCount,
    diskImage: '',
    ssHostPort: ssHostPort,
    cpu: '',
    machineType: '',
    resourcesDiskImage: '',
    firmware: ''
  }

  let executor = jasmine.createSpyObj<Executor>('executor', ['execute'])
  let vm = new Vm('', '', architecture, input, config, executor)

  let getFlagValue = (flag: string) => vm.command[vm.command.indexOf(flag) + 1]
  let actualMemory = () => getFlagValue('-m')
  let actualSmp = () => getFlagValue('-smp')
  let actualNetworkBackend = () => getFlagValue('-netdev')

  beforeEach(() => {
    executor = jasmine.createSpyObj<Executor>('executor', ['execute'])
    vm = new Vm('', '', architecture, input, config, executor)
  })

  describe('command', () => {
    it('constucts a command with the correct memory configuration', () => {
      expect(actualMemory()).toEqual(memory)
    })

    it('constucts a command with the correct SMP configuration', () => {
      expect(actualSmp()).toEqual(cpuCount.toString())
    })

    it('constucts a command with the IPv6 disabled for the network backend', () => {
      expect(actualNetworkBackend()).toEqual(
        `user,id=user.0,hostfwd=tcp:127.0.0.1:${ssHostPort}-:22,ipv6=off`
      )
    })

    it('constucts a command with the network device set to "e1000"', () => {
      expect(vm.command).toContain('e1000,netdev=user.0,addr=0x03')
    })
  })

  describe('execute', () => {
    let buffer = Buffer.from('foo')

    it('executes the given command', async () => {
      await vm.execute('foo')

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'ssh',
        ['-t', 'user@cross_platform_actions_host'],
        jasmine.objectContaining({input: buffer})
      )
    })
  })

  describe('runScript', () => {
    it('runs the script in the VM over SSH', async () => {
      await vm.runScript('foo', Shell.default)

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'ssh',
        jasmine.arrayContaining(['user@cross_platform_actions_host']),
        jasmine.objectContaining({input: Buffer.from('foo')})
      )
    })
  })

  describe('synchronizePaths', () => {
    it('fixes ownership of the work directory after syncing', async () => {
      const buffer = Buffer.from(
        `chown -R $(id -u):$(id -g) '${vm.workDirectory}'`
      )

      await vm.synchronizePaths()

      expect(executor.execute).toHaveBeenCalledWith(
        'ssh',
        ['-t', 'user@cross_platform_actions_host'],
        jasmine.objectContaining({input: buffer})
      )
    })
  })

  describe('setupWorkDirectory', () => {
    it('sets up the working directory', async () => {
      let homeDirectory = '/home/runner/work'
      let workDirectory = '/home/runner/work/repo/repo'
      let buffer = Buffer.from("mkdir -p '/home/runner/work/repo/repo'")

      await vm.setupWorkDirectory(homeDirectory, workDirectory)

      expect(executor.execute).toHaveBeenCalledWith(
        'ssh',
        ['-t', 'user@cross_platform_actions_host'],
        jasmine.objectContaining({input: buffer})
      )
    })
  })
})
