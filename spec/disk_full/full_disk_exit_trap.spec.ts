import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {spawnSync} from 'child_process'
import type {SpawnSyncReturns} from 'child_process'

import {RunnerDiskFullRecord} from '../../src/disk_full/runner_disk_full_record'
import {fullDiskExitTrap} from '../../src/disk_full/full_disk_exit_trap'

describe('fullDiskExitTrap', () => {
  let record: RunnerDiskFullRecord

  const runScriptExitingWith = (exitCode: number): SpawnSyncReturns<string> =>
    spawnSync(
      '/bin/sh',
      ['-c', `${fullDiskExitTrap(record)}\nexit ${exitCode}`],
      {
        encoding: 'utf8'
      }
    )

  beforeEach(() => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-disk-full-'))
    record = new RunnerDiskFullRecord(path.join(directory, 'disk-full'))
  })

  it('fails the step with an error when the runner ran out of disk space', () => {
    record.save()

    const result = runScriptExitingWith(255)

    expect(result.stdout).toEqual(
      "::error::The runner ran out of disk space for the VM's disk image, so " +
        'the VM was stopped and its disk image deleted. The disk image grows ' +
        'on the runner as the guest writes to its disk. Free up disk space on ' +
        'the runner before the VM starts, or use a runner with more disk ' +
        'space.\n'
    )
    expect(result.status).toEqual(255)
  })

  it('adds nothing to a failure when the runner had disk space left', () => {
    const result = runScriptExitingWith(255)

    expect(result.stdout).toEqual('')
    expect(result.status).toEqual(255)
  })

  it('adds nothing to a script that succeeded', () => {
    record.save()

    const result = runScriptExitingWith(0)

    expect(result.stdout).toEqual('')
    expect(result.status).toEqual(0)
  })
})
