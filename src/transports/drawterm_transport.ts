import * as exec from '@actions/exec'

import {Shell} from '../action/shell'
import {ExecExecutor, ExecuteOptions, Executor} from '../utility'
import {Drawterm, runnerRootInGuest} from './drawterm'
import {shQuote} from './quote'
import {RcSession} from './rc_session'
import {RemoteShell} from './transport'

export class DrawtermTransport implements RemoteShell {
  private readonly drawterm: Drawterm
  private readonly session: RcSession
  private readonly executor: Executor

  constructor({
    drawterm,
    session,
    executor = new ExecExecutor()
  }: {
    drawterm: Drawterm
    session: RcSession
    executor?: Executor
  }) {
    this.drawterm = drawterm
    this.session = session
    this.executor = executor
  }

  async execute(
    command: string,
    options: ExecuteOptions = {}
  ): Promise<number> {
    const {silent, ignoreReturnCode} = options
    return await this.sh([this.commandLine(command)], {
      silent,
      ignoreReturnCode
    })
  }

  async isReachable(timeout: number): Promise<boolean> {
    const probe = this.probeCommandLine(timeout)
    return (await this.sh([probe], {ignoreReturnCode: true})) === 0
  }

  async runScript(
    script: string,
    shell: Shell,
    workDirectory: string
  ): Promise<number> {
    const body = this.runFileFunctionBody(workDirectory, shell)
    const program = `set -eu\nrun_file_in_vm() {\n${body}\n}\nrun_file_in_vm "$1"`
    const input = Buffer.from(script)

    return await this.sh([program, 'sh', '-'], {input})
  }

  commandLine(command: string): string {
    return this.drawterm.commandLine(shQuote(command))
  }

  rebootCommandLine(rebootCommand: string): string {
    return `timeout 30 ${this.commandLine(rebootCommand)}`
  }

  // QEMU accepts the forwarded connection before the guest listens, and
  // drawterm then waits for the guest instead of failing.
  probeCommandLine(timeout: number): string {
    return `timeout ${timeout} ${this.commandLine('exit')}`
  }

  // rc reading commands from drawterm's standard input is interactive and
  // prints its prompt, so the session runs a file read from the runner.
  runFileFunctionBody(workDirectory: string, shell: Shell): string {
    const print = this.session
      .printCommands(workDirectory, shell, '$session/script')
      .map(command => `    ${command}`)
    const sessionFile = `${runnerRootInGuest}$session/session.rc`
    const run = this.drawterm.commandLine(`". ${sessionFile}"`)

    return [
      '  session=$(mktemp -d)',
      '  cat "$1" > "$session/script"',
      '  [ -z "$(tail -c 1 "$session/script")" ] || echo >> "$session/script"',
      ...['  {', ...print, '  } > "$session/session.rc"'],
      `  status=0; ${run} || status=$?`,
      '  rm -rf "$session"; return "$status"'
    ].join('\n')
  }

  private async sh(args: string[], options: exec.ExecOptions): Promise<number> {
    return await this.executor.execute('sh', ['-c', ...args], options)
  }
}
