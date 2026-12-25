import {Shell} from '../../src/action/shell'
import {SshTransport} from '../../src/transports/ssh_transport'
import {Executor} from '../../src/utility'

describe('SshTransport', () => {
  const target = 'runner@cross_platform_actions_host'
  let executor: jasmine.SpyObj<Executor>
  let transport: SshTransport

  beforeEach(() => {
    executor = jasmine.createSpyObj<Executor>('Executor', ['execute'])
    executor.execute.and.resolveTo(0)
    transport = new SshTransport({user: 'runner', executor})
  })

  describe('execute', () => {
    it('sends the command to the guest on standard input', async () => {
      await transport.execute('ls -l', {silent: true, ignoreReturnCode: true})

      expect(executor.execute).toHaveBeenCalledOnceWith('ssh', ['-t', target], {
        input: Buffer.from('ls -l'),
        silent: true,
        ignoreReturnCode: true
      })
    })

    it('returns the exit code of the command', async () => {
      executor.execute.and.resolveTo(3)

      expect(await transport.execute('false')).toEqual(3)
    })
  })

  describe('isReachable', () => {
    it('bounds the connection attempt by the given timeout', async () => {
      await transport.isReachable(2)

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'ssh',
        ['-t', '-o', 'ConnectTimeout=2', target],
        jasmine.objectContaining({
          input: Buffer.from('true'),
          ignoreReturnCode: true
        })
      )
    })

    it('is reachable when the probe succeeds', async () => {
      expect(await transport.isReachable(2)).toBeTrue()
    })

    it('is not reachable when the probe fails', async () => {
      executor.execute.and.resolveTo(255)

      expect(await transport.isReachable(2)).toBeFalse()
    })
  })

  describe('runScript', () => {
    it("runs the script with the user's login shell in the work directory", async () => {
      await transport.runScript('echo foo', Shell.default, '/home/runner/work')

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'ssh',
        [
          '-t',
          target,
          'sh',
          '-c',
          `'cd "/home/runner/work" && exec "$SHELL" -e'`
        ],
        {input: Buffer.from('echo foo')}
      )
    })

    it('runs the script with the given shell', async () => {
      await transport.runScript('echo foo', Shell.bash, '/home/runner/work')

      expect(executor.execute).toHaveBeenCalledOnceWith(
        'ssh',
        jasmine.arrayContaining([`'cd "/home/runner/work" && exec "bash" -e'`]),
        jasmine.anything()
      )
    })
  })

  describe('custom shell commands', () => {
    it('runs a command in the guest', () => {
      expect(transport.commandLine("chown -R 'a b'")).toEqual(
        `ssh -t ${target} 'chown -R '\\''a b'\\'''`
      )
    })

    it('runs a command in a session that ends when the guest goes away', () => {
      expect(transport.boundedCommandLine('sudo reboot')).toEqual(
        'ssh -t -o ServerAliveInterval=5 -o ServerAliveCountMax=3 ' +
          `${target} 'sudo reboot'`
      )
    })

    it('probes the guest', () => {
      expect(transport.probeCommandLine(2)).toEqual(
        `ssh -t -o ConnectTimeout=2 ${target} true`
      )
    })

    it('runs the file given as the first argument in the work directory', () => {
      expect(
        transport.runFileFunctionBody('/home/runner/work', Shell.default)
      ).toEqual(
        '  send_env_opts=""\n' +
          '  for name in $env_var_names; do\n' +
          '    send_env_opts="$send_env_opts -o SendEnv=$name"\n' +
          '  done\n' +
          `  ssh -t $send_env_opts ${target} "mkdir -p ''/home/runner/work'' ` +
          `&& cd ''/home/runner/work'' && exec "\\$SHELL" -e" < "$1"`
      )
    })

    it('runs the file with the given shell', () => {
      expect(
        transport.runFileFunctionBody('/home/runner/work', Shell.bash)
      ).toContain('exec "bash" -e" < "$1"')
    })
  })
})
