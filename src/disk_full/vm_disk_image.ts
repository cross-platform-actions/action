import * as fs from 'fs'

export class VmDiskImage {
  readonly path: string

  constructor(path: string) {
    this.path = path
  }

  delete(): void {
    fs.rmSync(this.path, {force: true})
  }
}
