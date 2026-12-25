import * as architecture from '../architecture'
import type {OperatingSystem} from '../operating_system'
import * as os from '../operating_systems/kind'
import {getOrThrow, Class} from '../utility'
import * as hypervisor from '../hypervisor'

export abstract class Factory {
  readonly architecture: architecture.Architecture

  constructor(arch: architecture.Architecture) {
    this.architecture = arch
  }

  // The canonical name of the operating system this factory creates.
  static get operatingSystemName(): string {
    return this.name.toLocaleLowerCase().replace(/factory$/, '')
  }

  static for(kind: os.Kind, arch: architecture.Architecture): Factory {
    const cls = getOrThrow(factories, kind.name)
    return new cls(arch)
  }

  create(version: string, vmm: hypervisor.Hypervisor): OperatingSystem {
    this.validateHypervisor(vmm.kind)
    return this.createImpl(version, vmm)
  }

  abstract createImpl(
    version: string,
    hypervisor: hypervisor.Hypervisor
  ): OperatingSystem

  protected validateHypervisor(kind: hypervisor.Kind): void {
    switch (kind) {
      case hypervisor.Kind.qemu:
        break
      default:
        throw new Error(`Internal Error: Unhandled hypervisor kind: ${kind}`)
    }
  }
}

export type OperatingSystemClass = Class<OperatingSystem> & {
  readonly canonicalName: string
}

type FactoryClass = Class<Factory> & {readonly operatingSystemName: string}

export function operatingSystem(classObject: OperatingSystemClass): void {
  register(classObject.canonicalName, classObject)
}

export function factory(classObject: FactoryClass): void {
  registerFactory(classObject.operatingSystemName, classObject)
}

export function isValid(name: string): boolean {
  return operatingSystems.has(name)
}

function register(name: string, type: Class<OperatingSystem>): void {
  operatingSystems.set(name, type)
}

const operatingSystems: Map<string, Class<OperatingSystem>> = new Map<
  string,
  Class<OperatingSystem>
>()

function registerFactory(name: string, type: Class<Factory>): void {
  factories.set(name, type)
}

const factories: Map<string, Class<Factory>> = new Map<string, Class<Factory>>()
