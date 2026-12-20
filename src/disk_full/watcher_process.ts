import * as fs from 'fs'
import * as path from 'path'
import {spawn} from 'child_process'

import {Clock, SystemClock} from '../clock'
import {Deadline} from '../deadline'
import {RunnerDiskFullRecord} from './runner_disk_full_record'

export interface Launcher {
  launch(args: string[]): void
}

export class DetachedNodeLauncher implements Launcher {
  static readonly bundledScript = path.join(
    __dirname,
    'disk_full_watcher',
    'index.js'
  )

  private readonly script: string

  constructor(script = DetachedNodeLauncher.bundledScript) {
    this.script = script
  }

  launch(args: string[]): void {
    spawn(process.execPath, [this.script, ...args], {
      detached: true,
      stdio: 'ignore'
    }).unref()
  }
}

export class DiskFullWatcherProcess {
  static readonly defaultSocketPath = '/tmp/cross-platform-actions-qmp.sock'
  private static readonly startTimeout = 10

  private readonly socketPath: string
  private readonly record: RunnerDiskFullRecord
  private readonly launcher: Launcher
  private readonly clock: Clock

  constructor({
    socketPath = DiskFullWatcherProcess.defaultSocketPath,
    record = new RunnerDiskFullRecord(),
    launcher = new DetachedNodeLauncher(),
    clock = new SystemClock()
  }: {
    socketPath?: string
    record?: RunnerDiskFullRecord
    launcher?: Launcher
    clock?: Clock
  } = {}) {
    this.socketPath = socketPath
    this.record = record
    this.launcher = launcher
    this.clock = clock
  }

  get qemuFlags(): string[] {
    return ['-qmp', `unix:${this.socketPath}`]
  }

  async start(diskImage: string): Promise<void> {
    this.record.clear()
    fs.rmSync(this.socketPath, {force: true})
    this.launcher.launch([this.socketPath, this.record.path, diskImage])
    await this.waitUntilListening()
  }

  private async waitUntilListening(): Promise<void> {
    const deadline = new Deadline(
      DiskFullWatcherProcess.startTimeout,
      this.clock
    )

    while (!this.isListening) {
      if (deadline.hasPassed) throw this.notListeningError
      await deadline.sleepAtMost(100)
    }
  }

  private get isListening(): boolean {
    return fs.existsSync(this.socketPath)
  }

  private get notListeningError(): Error {
    return Error(
      `The disk space watcher did not listen on ${this.socketPath} ` +
        `within ${DiskFullWatcherProcess.startTimeout} seconds`
    )
  }
}
