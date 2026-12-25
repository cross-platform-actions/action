import NineFront from '../../../src/operating_systems/ninefront/ninefront'
import '../../../src/operating_systems/ninefront/factory'
import {Host} from '../../../src/host'
import * as arch from '../../../src/architectures/factory'
import * as archKind from '../../../src/architectures/kind'
import * as os from '../../../src/operating_systems/kind'
import {Factory} from '../../../src/operating_systems/factory'
import * as ninefrontQemuVm from '../../../src/operating_systems/ninefront/qemu_vm'
import {Input} from '../../../src/action/input'
import {OperatingSystem} from '../../../src/operating_system'

describe('9front OperatingSystem', () => {
  const host = Host.create('linux')
  const osKind = os.Kind.for('9front')
  const architecture = arch.create(
    archKind.Kind.x86_64,
    host,
    osKind,
    host.hypervisor
  )
  const nineFront: OperatingSystem = new NineFront(architecture, '11952')

  const hypervisorDirectory = 'hypervisor/directory'
  const resourcesDirectory = 'resources/directory'
  const firmwareDirectory = 'firmware/directory'
  const input = new Input(host)

  const config = {
    memory: '4G',
    cpuCount: 4,
    diskImage: '',
    resourcesDiskImage: ''
  }

  it('is selected as 9front', () => {
    expect(osKind.is(NineFront)).toBeTrue()
  })

  it('is created by its factory', () => {
    const created = Factory.for(osKind, architecture).create(
      '11952',
      host.hypervisor
    )

    expect(created).toBeInstanceOf(NineFront)
  })

  it('downloads a bundled image from the 9front builder', () => {
    expect(nineFront.virtualMachineImageUrl).toEqual(
      'https://github.com/cross-platform-actions/9front-builder/' +
        `releases/download/${nineFront.virtualMachineImageReleaseVersion}/` +
        '9front-11952-x86-64.tar.zst'
    )
  })

  it('requires no SSH key, not even for an image supplied by the user', () => {
    expect(nineFront.sshKeyRequiredFor('https://example.com/image')).toBe(false)
  })

  it('does not require an SSH key for its own images', () => {
    expect(nineFront.requiresSshKey).toBeFalse()
  })

  it('does not support rebooting', () => {
    expect(nineFront.supportsReboot).toBeFalse()
  })

  describe('createVirtualMachine', () => {
    it('creates a 9front virtual machine', () => {
      const qemuVmSpy = spyOn(ninefrontQemuVm, 'Vm')

      nineFront.createVirtualMachine(
        hypervisorDirectory,
        resourcesDirectory,
        firmwareDirectory,
        input,
        config
      )

      expect(qemuVmSpy).toHaveBeenCalledOnceWith(
        hypervisorDirectory,
        resourcesDirectory,
        architecture,
        input,
        {
          ...config,
          ssHostPort: 2847,
          cpu: 'max',
          machineType: 'q35',
          firmware: `${firmwareDirectory}/share/qemu/bios-256k.bin`,
          microvmFirmware: `${firmwareDirectory}/share/qemu/qboot.rom`,
          kernel: `${resourcesDirectory}/kernel`
        }
      )
    })
  })
})
