import {QmpConnection} from '../qmp/connection'
import {RunnerDiskFullRecord} from './runner_disk_full_record'
import {VmDiskImage} from './vm_disk_image'
import {DiskFullWatcher} from './watcher'

async function main(): Promise<void> {
  const [socketPath, recordPath, diskImagePath] = process.argv.slice(2)

  new DiskFullWatcher({
    monitor: await QmpConnection.accept(socketPath),
    record: new RunnerDiskFullRecord(recordPath),
    diskImage: new VmDiskImage(diskImagePath)
  }).watch()
}

main()
