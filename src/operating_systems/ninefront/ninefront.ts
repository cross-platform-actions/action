import {operatingSystem} from '../factory'
import versions from '../../version'
import {Qemu} from '../qemu'
import * as qemu_vm from './qemu_vm'
import {Class} from '../../utility'
import {Vm as QemuVm} from '../../qemu_vm'

@operatingSystem
export default class NineFront extends Qemu {
  static override get canonicalName(): string {
    return '9front'
  }

  get virtualMachineImageReleaseVersion(): string {
    return versions.operating_system['9front']
  }

  get vmClass(): Class<QemuVm> {
    return qemu_vm.Vm
  }

  protected override get imageFileExtension(): string {
    return NineFront.bundleFileExtension
  }

  override get requiresSshKey(): boolean {
    return false
  }

  override sshKeyRequiredFor(): boolean {
    return false
  }

  // Only the hostowner, `glenda`, can halt the file server before rebooting,
  // and the action connects as `runner`.
  override get supportsReboot(): boolean {
    return false
  }
}
