import {shQuote} from './quote'

// drawterm exports its own namespace at /mnt/term, where its devices (/dev,
// /env, /mnt, /proc, /root, /srv and others) shadow the runner's directories of
// the same name. The runner's whole file system is under /root, unshadowed.
export const runnerRootInGuest = '/mnt/term/root'

export class Drawterm {
  private readonly path: string
  private readonly rcpuPort: number
  private readonly authPort: number
  private readonly user: string
  private readonly password: string

  constructor({
    path,
    rcpuPort,
    authPort,
    user,
    password
  }: {
    path: string
    rcpuPort: number
    authPort: number
    user: string
    password: string
  }) {
    this.path = path
    this.rcpuPort = rcpuPort
    this.authPort = authPort
    this.user = user
    this.password = password
  }

  // drawterm reads the password from $PASS.
  commandLine(quotedCommand: string): string {
    return [
      `env PASS=${shQuote(this.password)}`,
      shQuote(this.path),
      '-G',
      `-h ${shQuote(this.address(this.rcpuPort))}`,
      `-a ${shQuote(this.address(this.authPort))}`,
      `-u ${shQuote(this.user)}`,
      `-c ${quotedCommand}`
    ].join(' ')
  }

  private address(port: number): string {
    return `tcp!127.0.0.1!${port}`
  }
}
