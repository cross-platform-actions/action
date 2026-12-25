import {spawnSync} from 'child_process'

import {Shell} from '../../src/action/shell'
import {ForwardedEnvironment} from '../../src/transports/forwarded_environment'
import {RcSession} from '../../src/transports/rc_session'
import {SharedWorkspace} from '../../src/transports/shared_workspace'

describe('RcSession', () => {
  const session = new RcSession({
    workspace: new SharedWorkspace('/home/runner/work'),
    environment: new ForwardedEnvironment(['FOO'])
  })

  const print = (shell: Shell, env: Record<string, string> = {}): string => {
    const commands = session.printCommands(
      '/home/runner/work/a/a',
      shell,
      '$session/script'
    )
    const script = `session=/tmp/s\n${commands.join('\n')}`

    return spawnSync('/bin/sh', ['-c', script], {
      env: {PATH: process.env['PATH'], ...env},
      encoding: 'utf8'
    }).stdout
  }

  it('stops at the first failing command', () => {
    expect(print(Shell.default).split('\n')[0]).toEqual('flag e +')
  })

  it('sets the forwarded environment', () => {
    expect(print(Shell.default, {FOO: 'foo'})).toContain("\nFOO='foo'\n")
  })

  it('changes to the shared work directory', () => {
    expect(print(Shell.default)).toContain(
      "\nbind -c '/mnt/term/root/home/runner/work' '/home/runner/work'\n" +
        "cd '/home/runner/work/a/a'\n"
    )
  })

  it('runs the script on the runner with rc by default', () => {
    expect(print(Shell.default)).toMatch(
      /\nexec rc -e \/mnt\/term\/root\/tmp\/s\/script\n$/
    )
  })

  it('runs the script with the given shell', () => {
    expect(print(Shell.bash)).toContain(
      '\nexec bash -e /mnt/term/root/tmp/s/script'
    )
  })
})
