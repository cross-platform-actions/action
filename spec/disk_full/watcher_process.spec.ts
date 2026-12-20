import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

import {RunnerDiskFullRecord} from '../../src/disk_full/runner_disk_full_record'
import {
  DiskFullWatcherProcess,
  Launcher
} from '../../src/disk_full/watcher_process'
import {FakeClock} from '../support/fake_clock'

class FakeWatcherLauncher implements Launcher {
  args: string[] = []

  private readonly createsSocket: boolean

  constructor({createsSocket}: {createsSocket: boolean}) {
    this.createsSocket = createsSocket
  }

  launch(args: string[]): void {
    this.args = args
    if (this.createsSocket) fs.writeFileSync(args[0], '')
  }
}

describe('DiskFullWatcherProcess', () => {
  const diskImage = '/vm/disk.raw'
  let socketPath: string
  let record: RunnerDiskFullRecord
  let clock: FakeClock

  const createProcess = (launcher: Launcher): DiskFullWatcherProcess =>
    new DiskFullWatcherProcess({socketPath, record, launcher, clock})

  beforeEach(() => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-watcher-'))
    socketPath = path.join(directory, 'qmp.sock')
    record = new RunnerDiskFullRecord(path.join(directory, 'disk-full'))
    clock = new FakeClock()
  })

  describe('qemuFlags', () => {
    it('connects QEMU to the watcher as a QMP client', () => {
      const process = createProcess(
        new FakeWatcherLauncher({createsSocket: true})
      )

      expect(process.qemuFlags).toEqual(['-qmp', `unix:${socketPath}`])
    })
  })

  describe('start', () => {
    it('launches the watcher with its socket, the record to keep and the disk image', async () => {
      const launcher = new FakeWatcherLauncher({createsSocket: true})

      await createProcess(launcher).start(diskImage)

      expect(launcher.args).toEqual([socketPath, record.path, diskImage])
    })

    it('forgets that the runner ran out of disk space for an earlier VM', async () => {
      record.save()

      await createProcess(new FakeWatcherLauncher({createsSocket: true})).start(
        diskImage
      )

      expect(record.isPresent).toBeFalse()
    })

    it('waits for a new watcher rather than a stale socket', async () => {
      fs.writeFileSync(socketPath, '')
      const process = createProcess(
        new FakeWatcherLauncher({createsSocket: false})
      )

      await expectAsync(process.start(diskImage)).toBeRejected()
    })

    it('gives up when the watcher does not listen in time', async () => {
      const process = createProcess(
        new FakeWatcherLauncher({createsSocket: false})
      )

      await expectAsync(process.start(diskImage)).toBeRejectedWithError(
        `The disk space watcher did not listen on ${socketPath} within 10 seconds`
      )
      expect(clock.now()).toEqual(10000)
    })
  })
})
