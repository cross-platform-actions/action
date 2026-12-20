import {Vm} from '../src/qemu_vm'
import {RunnerDiskFullRecord} from '../src/disk_full/runner_disk_full_record'
import {DiskFullWatcherProcess} from '../src/disk_full/watcher_process'
import {ExecExecutor} from '../src/utility'
import {Host} from '../src/host'
import {Input} from '../src/action/input'
import {SystemClock} from '../src/clock'
import * as arch from '../src/architectures/factory'
import * as archKind from '../src/architectures/kind'
import * as os from '../src/operating_systems/kind'
import '../src/operating_systems/freebsd/freebsd'

class TestVm extends Vm {
  protected get hardDriverFlags(): string[] {
    return []
  }
}

describe('qemu_vm.Vm', () => {
  const host = Host.create('linux')
  const architecture = arch.create(
    archKind.Kind.x86_64,
    host,
    os.Kind.for('freebsd'),
    host.hypervisor
  )

  const configuration = {
    memory: '6G',
    cpuCount: 2,
    diskImage: '',
    ssHostPort: 2847,
    cpu: '',
    machineType: '',
    resourcesDiskImage: '',
    firmware: ''
  }

  describe('command', () => {
    it("connects QEMU's QMP monitor to the disk space watcher", () => {
      const watcher = new DiskFullWatcherProcess({
        socketPath: '/watcher/qmp.sock',
        record: new RunnerDiskFullRecord('/watcher/disk-full')
      })
      const vm = new TestVm(
        '',
        '',
        architecture,
        new Input(host),
        configuration,
        new ExecExecutor(),
        new SystemClock(),
        watcher
      )
      const qmpFlag = vm.command.indexOf('-qmp')

      expect(vm.command[qmpFlag + 1]).toEqual('unix:/watcher/qmp.sock')
    })
  })
})
