import {runnerRootInGuest} from './drawterm'
import {rcQuote} from './quote'

// drawterm exports the runner's file system to the guest, live and in both
// directions, for the duration of the session.
export class SharedWorkspace {
  private readonly hostHomeDirectory: string

  constructor(hostHomeDirectory: string) {
    this.hostHomeDirectory = hostHomeDirectory
  }

  rcCommands(workDirectory: string): string[] {
    const home = rcQuote(this.hostHomeDirectory)
    const exported = rcQuote(`${runnerRootInGuest}${this.hostHomeDirectory}`)

    return [
      `mkdir -p ${mountPoints}^${home}`,
      ...this.ancestors.map(directory => this.unionMountPoint(directory)),
      `bind -c ${exported} ${home}`,
      `cd ${rcQuote(workDirectory)}`
    ]
  }

  private unionMountPoint(directory: string): string {
    const quoted = rcQuote(directory)
    return `bind -a ${mountPoints}^${quoted} ${quoted}`
  }

  private get ancestors(): string[] {
    const components = this.hostHomeDirectory.split('/').filter(c => c !== '')

    return components.map(
      (_, index) => `/${components.slice(0, index).join('/')}`
    )
  }
}

// A bind needs an existing directory to bind onto, and the user can only
// create directories below its own home. A union only adds the names its
// target lacks, so every directory above the home directory needs one.
const mountPoints = '$home/cpa/root'
