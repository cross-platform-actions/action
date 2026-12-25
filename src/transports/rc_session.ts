import {Shell, toString as shellToString} from '../action/shell'
import {runnerRootInGuest} from './drawterm'
import {ForwardedEnvironment} from './forwarded_environment'
import {shQuote} from './quote'
import {SharedWorkspace} from './shared_workspace'

export class RcSession {
  private readonly workspace: SharedWorkspace
  private readonly environment: ForwardedEnvironment

  constructor({
    workspace,
    environment
  }: {
    workspace: SharedWorkspace
    environment: ForwardedEnvironment
  }) {
    this.workspace = workspace
    this.environment = environment
  }

  printCommands(
    workDirectory: string,
    shell: Shell,
    scriptPathInDoubleQuotes: string
  ): string[] {
    const workspace = this.workspace.rcCommands(workDirectory).map(shQuote)
    const exec = `exec ${this.shellName(
      shell
    )} -e ${runnerRootInGuest}${scriptPathInDoubleQuotes}`

    return [
      "echo 'flag e +'",
      this.environment.printRcAssignments,
      `printf '%s\\n' ${workspace.join(' ')}`,
      `echo "${exec}"`
    ]
  }

  private shellName(shell: Shell): string {
    return shell === Shell.default ? 'rc' : shellToString(shell)
  }
}
