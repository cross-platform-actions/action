import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

import {Vm} from '../src/qemu_vm'
import {Configuration} from '../src/vm'
import {Class} from '../src/utility'
import {Host} from '../src/host'
import {Input} from '../src/action/input'
import * as arch from '../src/architectures/factory'
import * as archKind from '../src/architectures/kind'
import * as osKind from '../src/operating_systems/kind'
import '../src/operating_systems/dragonflybsd/dragonflybsd'
import '../src/operating_systems/freebsd/freebsd'
import '../src/operating_systems/haiku/haiku'
import '../src/operating_systems/midnightbsd/midnightbsd'
import '../src/operating_systems/netbsd/netbsd'
import '../src/operating_systems/omnios/omnios'
import '../src/operating_systems/openbsd/openbsd'
import '../src/operating_systems/openindiana/openindiana'
import * as dragonflybsd from '../src/operating_systems/dragonflybsd/qemu_vm'
import * as freebsd from '../src/operating_systems/freebsd/qemu_vm'
import * as haiku from '../src/operating_systems/haiku/qemu_vm'
import * as midnightbsd from '../src/operating_systems/midnightbsd/qemu_vm'
import * as netbsd from '../src/operating_systems/netbsd/qemu_vm'
import * as netbsdSparc64 from '../src/operating_systems/netbsd/sparc64_vm'
import * as omnios from '../src/operating_systems/omnios/qemu_vm'
import * as openbsd from '../src/operating_systems/openbsd/qemu_vm'
import * as openindiana from '../src/operating_systems/openindiana/qemu_vm'

const qemuVms: [string, archKind.Kind, Class<Vm>][] = [
  ['dragonflybsd', archKind.Kind.x86_64, dragonflybsd.Vm],
  ['freebsd', archKind.Kind.x86_64, freebsd.QemuVm],
  ['freebsd', archKind.Kind.riscv64, freebsd.QemuVmRiscv64],
  ['haiku', archKind.Kind.x86_64, haiku.Vm],
  ['midnightbsd', archKind.Kind.x86_64, midnightbsd.Vm],
  ['netbsd', archKind.Kind.x86_64, netbsd.Vm],
  ['netbsd', archKind.Kind.x86_64, netbsd.MicrovmVm],
  ['netbsd', archKind.Kind.sparc64, netbsdSparc64.Vm],
  ['omnios', archKind.Kind.x86_64, omnios.Vm],
  ['openbsd', archKind.Kind.arm64, openbsd.QemuVm],
  ['openbsd', archKind.Kind.x86_64, openbsd.QemuVmX86_64],
  ['openindiana', archKind.Kind.x86_64, openindiana.Vm]
]

describe('QEMU VMs', () => {
  const host = Host.create('linux')
  let configuration: Configuration

  const drives = (vm: Vm): string[] =>
    vm.command.filter((_, index) => vm.command[index - 1] === '-drive')

  afterEach(() => delete process.env['INPUT_VERSION'])

  beforeEach(() => {
    process.env['INPUT_VERSION'] = '7.8'
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-drives-'))
    const resourcesDiskImage = path.join(directory, 'res.raw')
    fs.writeFileSync(resourcesDiskImage, '')

    configuration = {
      memory: '6G',
      cpuCount: 2,
      diskImage: path.join(directory, 'disk.raw'),
      ssHostPort: 2847,
      cpu: '',
      machineType: '',
      resourcesDiskImage,
      firmware: '',
      kernel: '',
      microvmFirmware: ''
    }
  })

  for (const [osName, kind, vmClass] of qemuVms) {
    it(`keeps the default write error policy, which pauses the VM when the runner's disk is full, on ${osName} ${archKind.Kind[kind]} ${vmClass.name}`, () => {
      const architecture = arch.create(
        kind,
        host,
        osKind.Kind.for(osName),
        host.hypervisor
      )
      const vm = new vmClass(
        '',
        '',
        architecture,
        new Input(host),
        configuration
      )

      expect(drives(vm).length).toBeGreaterThan(0)
      expect(drives(vm).filter(drive => drive.includes('werror='))).toEqual([])
    })
  }
})
