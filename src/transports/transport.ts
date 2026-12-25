import {Shell} from '../action/shell'
import {ExecuteOptions} from '../utility'

// Runs commands inside the guest on behalf of the action.
export interface Transport {
  execute(command: string, options?: ExecuteOptions): Promise<number>

  // Whether the guest accepts commands. A single probe takes at most `timeout`
  // seconds.
  isReachable(timeout: number): Promise<boolean>

  // Runs `script`, the `run` input, with `shell` in `workDirectory`, stopping
  // at the first failing command.
  runScript(
    script: string,
    shell: Shell,
    workDirectory: string
  ): Promise<number>
}

// The same as `Transport`, but as POSIX shell code for the custom shell,
// `cpa.sh`, which later steps run on the runner.
export interface CustomShellCommands {
  commandLine(command: string): string

  // Like `commandLine`, but the session ends when the guest goes away, as it
  // does when it reboots.
  boundedCommandLine(command: string): string

  probeCommandLine(timeout: number): string

  // The body of a shell function that runs the file given as its first
  // argument with `shell` in `workDirectory`. It also forwards the variables
  // named in `$env_var_names`.
  runFileFunctionBody(workDirectory: string, shell: Shell): string
}

export type RemoteShell = Transport & CustomShellCommands
