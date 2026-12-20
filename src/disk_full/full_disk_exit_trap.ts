import {commandToShellString} from '../vm_file_system_synchronizer'
import {RunnerDiskFullRecord} from './runner_disk_full_record'

export function fullDiskExitTrap(record: RunnerDiskFullRecord): string {
  const path = commandToShellString({program: record.path, args: []})
  const report = commandToShellString({
    program: 'echo',
    args: [`::error::${RunnerDiskFullRecord.message}`]
  })

  return `report_full_runner_disk() {
  status=$?
  if [ "$status" -ne 0 ] && [ -e ${path} ]; then
    ${report}
  fi
  exit "$status"
}
trap report_full_runner_disk EXIT`
}
