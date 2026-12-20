import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

import {RunnerDiskFullRecord} from '../../src/disk_full/runner_disk_full_record'
import {DiskFullWatcher} from '../../src/disk_full/watcher'
import {VmDiskImage} from '../../src/disk_full/vm_disk_image'
import {QmpMonitor} from '../../src/qmp/connection'
import {QmpMessage} from '../../src/qmp/message'

class FakeMonitor implements QmpMonitor {
  readonly commands: string[] = []
  recordedBeforeQuitting = false

  private listener: (message: QmpMessage) => void = () => {}
  private readonly record: RunnerDiskFullRecord

  constructor(record: RunnerDiskFullRecord) {
    this.record = record
  }

  onMessage(listener: (message: QmpMessage) => void): void {
    this.listener = listener
  }

  execute(command: string): void {
    this.commands.push(command)
    if (command === 'quit') this.recordedBeforeQuitting = this.record.isPresent
  }

  send(message: QmpMessage): void {
    this.listener(message)
  }
}

describe('DiskFullWatcher', () => {
  let record: RunnerDiskFullRecord
  let diskImage: VmDiskImage
  let monitor: FakeMonitor

  const noSpaceLeft = new QmpMessage({
    event: 'BLOCK_IO_ERROR',
    data: {device: 'drive0', nospace: true, action: 'stop'}
  })

  beforeEach(() => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-disk-full-'))
    record = new RunnerDiskFullRecord(path.join(directory, 'disk-full'))
    diskImage = new VmDiskImage(path.join(directory, 'disk.raw'))
    fs.writeFileSync(diskImage.path, '')
    monitor = new FakeMonitor(record)
    new DiskFullWatcher({monitor, record, diskImage}).watch()
  })

  it('negotiates capabilities, which QEMU sends no events before', () => {
    expect(monitor.commands).toEqual(['qmp_capabilities'])
  })

  it('quits QEMU when the VM stopped because the runner ran out of disk space', () => {
    monitor.send(noSpaceLeft)

    expect(monitor.commands).toEqual(['qmp_capabilities', 'quit'])
  })

  it('records that the runner ran out of disk space before quitting QEMU', () => {
    monitor.send(noSpaceLeft)

    expect(monitor.recordedBeforeQuitting).toBeTrue()
  })

  it("deletes the VM's disk image to give the runner its disk space back", () => {
    monitor.send(noSpaceLeft)

    expect(fs.existsSync(diskImage.path)).toBeFalse()
  })

  it('quits QEMU once, although QEMU reports every write that found no space', () => {
    monitor.send(noSpaceLeft)
    monitor.send(noSpaceLeft)

    expect(monitor.commands).toEqual(['qmp_capabilities', 'quit'])
  })

  it('leaves the VM alone for any other message', () => {
    monitor.send(new QmpMessage({event: 'STOP'}))

    expect(monitor.commands).toEqual(['qmp_capabilities'])
    expect(record.isPresent).toBeFalse()
    expect(fs.existsSync(diskImage.path)).toBeTrue()
  })
})
