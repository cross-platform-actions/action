import * as fs from 'fs'

export class RunnerDiskFullRecord {
  static readonly defaultPath = '/tmp/cross-platform-actions-disk-full'

  static readonly message =
    "The runner ran out of disk space for the VM's disk image, so the VM was " +
    'stopped and its disk image deleted. The disk image grows on the runner ' +
    'as the guest writes to its disk. Free up disk space on the runner ' +
    'before the VM starts, or use a runner with more disk space.'

  readonly path: string

  constructor(path: string = RunnerDiskFullRecord.defaultPath) {
    this.path = path
  }

  get isPresent(): boolean {
    return fs.existsSync(this.path)
  }

  save(): void {
    fs.writeFileSync(this.path, '')
  }

  clear(): void {
    fs.rmSync(this.path, {force: true})
  }

  errorToReport(failure: unknown): unknown {
    return this.isPresent ? Error(RunnerDiskFullRecord.message) : failure
  }
}
