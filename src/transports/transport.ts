import {Shell} from '../action/shell'
import {ExecuteOptions} from '../utility'

export interface Transport {
  execute(command: string, options?: ExecuteOptions): Promise<number>

  isReachable(timeout: number): Promise<boolean>

  runScript(
    script: string,
    shell: Shell,
    workDirectory: string
  ): Promise<number>
}

export interface CustomShellCommands {
  commandLine(command: string): string

  rebootCommandLine(rebootCommand: string): string

  probeCommandLine(timeout: number): string

  runFileFunctionBody(workDirectory: string, shell: Shell): string
}

export type RemoteShell = Transport & CustomShellCommands
