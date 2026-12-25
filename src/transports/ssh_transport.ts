import {Shell, toString as shellToString} from '../action/shell'
import {ExecExecutor, ExecuteOptions, Executor} from '../utility'
import * as vm from '../vm'
import {shQuote} from './quote'
import {RemoteShell} from './transport'

// Reaches the guest over SSH, through the host alias the action adds to the
// SSH configuration.
export class SshTransport implements RemoteShell {
  private readonly user: string
  private readonly executor: Executor

  constructor({
    user,
    executor = new ExecExecutor()
  }: {
    user: string
    executor?: Executor
  }) {
    this.user = user
    this.executor = executor
  }

  async execute(
    command: string,
    options: ExecuteOptions = {}
  ): Promise<number> {
    return await this.executor.execute('ssh', ['-t', this.target], {
      input: Buffer.from(command),
      silent: options.silent,
      ignoreReturnCode: options.ignoreReturnCode
    })
  }

  async isReachable(timeout: number): Promise<boolean> {
    const args = ['-t', '-o', `ConnectTimeout=${timeout}`, this.target]
    const options = {input: Buffer.from('true'), ignoreReturnCode: true}

    return (await this.executor.execute('ssh', args, options)) === 0
  }

  async runScript(
    script: string,
    shell: Shell,
    workDirectory: string
  ): Promise<number> {
    const sh = this.shellName(shell, '$SHELL')
    const command = `'cd "${workDirectory}" && exec "${sh}" -e'`
    const args = ['-t', this.target, 'sh', '-c', command]

    return await this.executor.execute('ssh', args, {
      input: Buffer.from(script)
    })
  }

  commandLine(command: string): string {
    return `ssh -t ${this.target} ${shQuote(command)}`
  }

  // A guest that dies while rebooting never closes the connection, and SSH
  // would then block for the full TCP retransmission time. ConnectTimeout
  // doesn't help, it only covers establishing the connection.
  boundedCommandLine(command: string): string {
    const keepAlive = '-o ServerAliveInterval=5 -o ServerAliveCountMax=3'
    return `ssh -t ${keepAlive} ${this.target} ${shQuote(command)}`
  }

  probeCommandLine(timeout: number): string {
    return `ssh -t -o ConnectTimeout=${timeout} ${this.target} true`
  }

  runFileFunctionBody(workDirectory: string, shell: Shell): string {
    const workDir = shQuote(workDirectory)
    const sh = this.shellName(shell, '\\$SHELL')
    const cd = `mkdir -p '${workDir}' && cd '${workDir}'`
    const remote = `"${cd} && exec "${sh}" -e"`

    return [
      '  send_env_opts=""',
      '  for name in $env_var_names; do',
      '    send_env_opts="$send_env_opts -o SendEnv=$name"',
      '  done',
      `  ssh -t $send_env_opts ${this.target} ${remote} < "$1"`
    ].join('\n')
  }

  private shellName(shell: Shell, loginShell: string): string {
    return shell === Shell.default ? loginShell : shellToString(shell)
  }

  private get target(): string {
    return `${this.user}@${vm.Vm.cpaHost}`
  }
}
