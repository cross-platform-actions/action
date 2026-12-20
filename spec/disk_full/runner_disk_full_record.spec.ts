import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

import {RunnerDiskFullRecord} from '../../src/disk_full/runner_disk_full_record'

describe('RunnerDiskFullRecord', () => {
  let record: RunnerDiskFullRecord

  beforeEach(() => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-disk-full-'))
    record = new RunnerDiskFullRecord(path.join(directory, 'disk-full'))
  })

  describe('errorToReport', () => {
    const error = new Error('ssh failed with exit code 255')

    it('keeps the error when the runner had disk space left', () => {
      expect(record.errorToReport(error)).toBe(error)
    })

    it('replaces the error when the runner ran out of disk space', () => {
      record.save()

      expect(record.errorToReport(error)).toEqual(
        Error(
          "The runner ran out of disk space for the VM's disk image, so the " +
            'VM was stopped and its disk image deleted. The disk image grows on ' +
            'the runner as the guest writes to its disk. Free up disk space on ' +
            'the runner before the VM starts, or use a runner with more disk ' +
            'space.'
        )
      )
    })

    it('keeps the error once the record has been cleared', () => {
      record.save()
      record.clear()

      expect(record.errorToReport(error)).toBe(error)
    })
  })
})
