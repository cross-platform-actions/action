import * as qemu_vm from './qemu_vm'
import {capMemory} from '../../utility'

// The NetBSD/i386 kernels have no PAE, so they use only the memory below
// 4 GiB. From 3.5 GiB, QEMU's `pc` machine moves everything above 3 GiB past
// 4 GiB, out of their reach.
export class Vm extends qemu_vm.Vm {
  private static readonly maxMemoryMebibytes = 3583

  protected override get memory(): string {
    return capMemory(this.configuration.memory, Vm.maxMemoryMebibytes)
  }
}
