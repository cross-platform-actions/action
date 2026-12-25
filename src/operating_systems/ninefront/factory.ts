import {OperatingSystem} from '../../operating_system'
import {factory} from '../factory'
import QemuFactory from '../qemu_factory'
import NineFront from './ninefront'

factory(
  class NineFrontFactory extends QemuFactory {
    static override get operatingSystemName(): string {
      return NineFront.canonicalName
    }

    override createImpl(version: string): OperatingSystem {
      return new NineFront(this.architecture, version)
    }
  }
)
