import * as fs from 'fs'
import * as nodeOs from 'os'
import * as path from 'path'

import {Vm} from '../../../src/operating_systems/ninefront/qemu_vm'
import * as arch from '../../../src/architectures/factory'
import * as archKind from '../../../src/architectures/kind'
import {Host} from '../../../src/host'
import * as os from '../../../src/operating_systems/kind'
import '../../../src/operating_systems/ninefront/ninefront'
import {Input} from '../../../src/action/input'
import {Shell} from '../../../src/action/shell'
import {Executor} from '../../../src/utility'
import * as vmModule from '../../../src/vm'

describe('9front QemuVm', () => {
  const diskImage = 'disk.img'

  const host = Host.create('linux')
  const architecture = arch.create(
    archKind.Kind.x86_64,
    host,
    os.Kind.for('9front'),
    host.hypervisor
  )
  const input = new Input(host)
  const config = {
    memory: '4G',
    cpuCount: 2,
    diskImage,
    ssHostPort: 2847,
    cpu: '',
    machineType: '',
    resourcesDiskImage: 'resources.img',
    firmware: ''
  }

  let executor: jasmine.SpyObj<Executor>
  let vm: Vm

  const flagValue = (flag: string): string =>
    vm.command[vm.command.indexOf(flag) + 1]

  beforeEach(() => {
    executor = jasmine.createSpyObj<Executor>('executor', ['execute'])
    executor.execute.and.resolveTo(0)
    vm = new Vm('', 'resources', architecture, input, config, executor)
  })

  describe('command', () => {
    it('constructs a command booting from a virtio block device', () => {
      expect(vm.command).toContain(
        'virtio-blk,drive=drive0,bootindex=0,addr=0x02'
      )
    })

    it('constructs a command attaching the disk image as a raw drive', () => {
      expect(vm.command).toContain(
        `if=none,file=${diskImage},id=drive0,cache=unsafe,discard=ignore,format=raw`
      )
    })

    it('constructs a command without the resources disk', () => {
      expect(vm.command.join(' ')).not.toContain('resources.img')
    })

    it("forwards the guest's rcpu and auth ports to the loopback address", () => {
      expect(flagValue('-netdev')).toEqual(
        'user,id=user.0,' +
          'hostfwd=tcp:127.0.0.1:17019-:17019,' +
          'hostfwd=tcp:127.0.0.1:10567-:567'
      )
    })
  })

  describe('execute', () => {
    it('executes the command over drawterm from the resources', async () => {
      await vm.execute('ls')

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'sh',
        ['-c', jasmine.stringContaining("'resources/drawterm' -G")],
        jasmine.anything()
      )
    })

    it('connects to the forwarded ports as runner', async () => {
      await vm.execute('ls')

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'sh',
        [
          '-c',
          jasmine.stringContaining(
            "-h 'tcp!127.0.0.1!17019' -a 'tcp!127.0.0.1!10567' -u 'runner'"
          )
        ],
        jasmine.anything()
      )
    })
  })

  describe('runScript', () => {
    it('runs the script over drawterm', async () => {
      await vm.runScript('ls', Shell.rc)

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'sh',
        jasmine.arrayContaining([jasmine.stringContaining('drawterm')]),
        jasmine.objectContaining({input: Buffer.from('ls')})
      )
    })
  })

  describe('init', () => {
    it('fails when the resources have no drawterm', async () => {
      await expectAsync(vm.init()).toBeRejectedWithError(
        /^drawterm, which 9front needs, is missing from the resources: resources\/drawterm/
      )
    })

    it('succeeds when the resources have drawterm', async () => {
      const resources = fs.mkdtempSync(path.join(nodeOs.tmpdir(), 'res-'))
      fs.writeFileSync(path.join(resources, 'drawterm'), '')
      const withDrawterm = new Vm('', resources, architecture, input, config)

      try {
        await expectAsync(withDrawterm.init()).toBeResolved()
      } finally {
        fs.rmSync(resources, {recursive: true})
      }
    })
  })

  describe('wait', () => {
    it('bounds each probe by five seconds', async () => {
      await vm.wait(10)

      expect(executor.execute).toHaveBeenCalledWith(
        'sh',
        ['-c', jasmine.stringMatching(/^timeout 5 /)],
        jasmine.anything()
      )
    })
  })

  describe('setupWorkDirectory', () => {
    it('runs nothing in the guest', async () => {
      const base: vmModule.Vm = vm
      await base.setupWorkDirectory('/home/runner/work', '/home/runner/work/a')

      expect(executor.execute).not.toHaveBeenCalled()
    })
  })

  describe('synchronizePaths', () => {
    it('copies nothing', async () => {
      await vm.synchronizePaths()
      await vm.synchronizeBack()

      expect(executor.execute).not.toHaveBeenCalled()
    })
  })
})
