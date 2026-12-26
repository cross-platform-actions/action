import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {spawnSync} from 'child_process'

import * as exec from '@actions/exec'

import {Shell} from '../../src/action/shell'
import {Drawterm} from '../../src/transports/drawterm'
import {DrawtermTransport} from '../../src/transports/drawterm_transport'
import {ForwardedEnvironment} from '../../src/transports/forwarded_environment'
import {RcSession} from '../../src/transports/rc_session'
import {SharedWorkspace} from '../../src/transports/shared_workspace'
import {Executor} from '../../src/utility'

const fakeDrawterm = `#!/bin/sh
printf '%s\\n' "$@" > "$OUT/args"
printf '%s' "$PASS" > "$OUT/pass"
for last; do :; done
session=$(dirname "\${last#. /mnt/term/root}")
cp "$session/session.rc" "$session/script" "$OUT/"
echo "$session" > "$OUT/session"
exit "\${FAKE_STATUS:-0}"
`

class SpawnExecutor implements Executor {
  constructor(private readonly env: Record<string, string>) {}

  async execute(
    commandLine: string,
    args: string[] = [],
    options: exec.ExecOptions = {}
  ): Promise<number> {
    const result = spawnSync(commandLine, args, {
      input: options.input,
      env: {...process.env, ...this.env}
    })

    return result.status ?? -1
  }
}

describe('DrawtermTransport', () => {
  let directory: string
  let out: string
  let drawterm: Drawterm

  const transportWith = (executor: Executor): DrawtermTransport =>
    new DrawtermTransport({
      drawterm,
      session: new RcSession({
        workspace: new SharedWorkspace('/home/runner/work'),
        environment: new ForwardedEnvironment([])
      }),
      executor
    })

  const read = (name: string): string =>
    fs.readFileSync(path.join(out, name), 'utf8')

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'drawterm-spec-'))
    out = path.join(directory, 'out')
    fs.mkdirSync(out)
    const drawtermPath = path.join(directory, 'drawterm')
    fs.writeFileSync(drawtermPath, fakeDrawterm, {mode: 0o755})

    drawterm = new Drawterm({
      path: drawtermPath,
      rcpuPort: 17019,
      authPort: 10567,
      user: 'runner',
      password: 'runner123'
    })
  })

  afterEach(() => fs.rmSync(directory, {recursive: true, force: true}))

  describe('execute', () => {
    it('runs the command over drawterm', async () => {
      const executor = jasmine.createSpyObj<Executor>('Executor', ['execute'])
      executor.execute.and.resolveTo(0)

      await transportWith(executor).execute('ls -l', {
        silent: true,
        ignoreReturnCode: true
      })

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'sh',
        ['-c', drawterm.commandLine("'ls -l'")],
        {silent: true, ignoreReturnCode: true}
      )
    })
  })

  describe('isReachable', () => {
    let executor: jasmine.SpyObj<Executor>

    beforeEach(() => {
      executor = jasmine.createSpyObj<Executor>('Executor', ['execute'])
      executor.execute.and.resolveTo(0)
    })

    it('bounds the probe by the given timeout', async () => {
      await transportWith(executor).isReachable(2)

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'sh',
        ['-c', `timeout 2 ${drawterm.commandLine("'exit'")}`],
        {ignoreReturnCode: true}
      )
    })

    it('is reachable when the probe succeeds', async () => {
      expect(await transportWith(executor).isReachable(2)).toBeTrue()
    })

    it('is not reachable when the probe fails', async () => {
      executor.execute.and.resolveTo(124)

      expect(await transportWith(executor).isReachable(2)).toBeFalse()
    })

    it('runs drawterm within the timeout', async () => {
      const spawn = new SpawnExecutor({OUT: out})

      expect(await transportWith(spawn).isReachable(5)).toBeTrue()
      expect(read('args')).toMatch(/-c\nexit\n$/)
    })
  })

  describe('runScript', () => {
    const run = async (
      shell = Shell.default,
      env: Record<string, string> = {},
      script = 'echo foo\n'
    ): Promise<number> =>
      transportWith(new SpawnExecutor({OUT: out, ...env})).runScript(
        script,
        shell,
        '/home/runner/work/repo/repo'
      )

    it('hands the script to the guest unchanged', async () => {
      await run()

      expect(read('script')).toEqual('echo foo\n')
    })

    it('ends the last line of the script, which rc requires', async () => {
      await run(Shell.default, {}, 'echo foo')

      expect(read('script')).toEqual('echo foo\n')
    })

    it('authenticates as the user', async () => {
      await run()

      expect(read('pass')).toEqual('runner123')
      expect(read('args')).toContain('-u\nrunner\n')
    })

    it('runs the session file it wrote, with the script', async () => {
      await run()

      const session = read('session').trim()
      expect(read('args')).toMatch(
        new RegExp(`\n-c\n\\. /mnt/term/root${session}/session\\.rc\n$`)
      )
      expect(read('session.rc')).toContain(`/mnt/term/root${session}/script\n`)
    })

    it('returns the exit code of the script', async () => {
      expect(await run(Shell.default, {FAKE_STATUS: '3'})).toEqual(3)
    })

    it('removes the session afterwards', async () => {
      await run()

      expect(fs.existsSync(read('session').trim())).toBeFalse()
    })
  })

  describe('custom shell commands', () => {
    const transport = (): DrawtermTransport =>
      transportWith(jasmine.createSpyObj<Executor>('Executor', ['execute']))

    it('runs a command over drawterm', () => {
      expect(transport().commandLine('fshalt -r')).toEqual(
        drawterm.commandLine("'fshalt -r'")
      )
    })

    it('probes the guest within the timeout', () => {
      expect(transport().probeCommandLine(2)).toEqual(
        `timeout 2 ${drawterm.commandLine("'exit'")}`
      )
    })
  })
})
