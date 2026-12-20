import {QmpMonitor} from '../qmp/connection'
import {QmpMessage} from '../qmp/message'
import {RunnerDiskFullRecord} from './runner_disk_full_record'
import {VmDiskImage} from './vm_disk_image'

export class DiskFullWatcher {
  private readonly monitor: QmpMonitor
  private readonly record: RunnerDiskFullRecord
  private readonly diskImage: VmDiskImage

  constructor({
    monitor,
    record,
    diskImage
  }: {
    monitor: QmpMonitor
    record: RunnerDiskFullRecord
    diskImage: VmDiskImage
  }) {
    this.monitor = monitor
    this.record = record
    this.diskImage = diskImage
  }

  watch(): void {
    this.monitor.onMessage(message => this.handle(message))
    this.monitor.execute('qmp_capabilities')
  }

  private handle(message: QmpMessage): void {
    if (!message.stopsVmForLackOfSpace || this.record.isPresent) return

    this.record.save()
    this.monitor.execute('quit')
    this.diskImage.delete()
  }
}
