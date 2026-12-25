import * as architecture from '../../src/architecture'
import * as vmModule from '../../src/vm'
import {OperatingSystem} from '../../src/operating_system'
import {
  Factory,
  factory,
  operatingSystem
} from '../../src/operating_systems/factory'
import QemuFactory from '../../src/operating_systems/qemu_factory'
import {Kind} from '../../src/operating_systems/kind'
import * as hypervisor from '../../src/hypervisor'

@operatingSystem
class RenamedOperatingSystem extends OperatingSystem {
  static override get canonicalName(): string {
    return '2renamed'
  }

  get virtualMachineImageReleaseVersion(): string {
    return 'v0.0.0'
  }

  get hypervisorUrl(): string {
    return ''
  }

  get ssHostPort(): number {
    return 2847
  }

  createVirtualMachine(): vmModule.Vm {
    throw Error('Not implemented')
  }
}

factory(
  class RenamedOperatingSystemFactory extends QemuFactory {
    static override get operatingSystemName(): string {
      return RenamedOperatingSystem.canonicalName
    }

    override createImpl(version: string): OperatingSystem {
      return new RenamedOperatingSystem(this.architecture, version)
    }
  }
)

const architectureStub = {
  host: {toString: (): string => 'linux'}
} as unknown as architecture.Architecture

describe('An operating system named other than its class', () => {
  const kind = Kind.for('2renamed')

  it('is recognized by its name', () => {
    expect(kind.name).toEqual('2renamed')
  })

  it('is the kind of its class', () => {
    expect(kind.is(RenamedOperatingSystem)).toBeTrue()
  })

  it('is created by its factory', () => {
    const os = Factory.for(kind, architectureStub).create(
      '1.0',
      new hypervisor.Qemu()
    )

    expect(os).toBeInstanceOf(RenamedOperatingSystem)
  })

  it('has its name', () => {
    const os = new RenamedOperatingSystem(architectureStub, '1.0')

    expect(os.name).toEqual('2renamed')
  })
})
