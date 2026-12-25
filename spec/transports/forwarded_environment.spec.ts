import {spawnSync} from 'child_process'

import {ForwardedEnvironment} from '../../src/transports/forwarded_environment'

const assignments = (
  forwarded: ForwardedEnvironment,
  environment: Record<string, string>,
  envVarNames = ''
): string[] => {
  const script = `env_var_names=${JSON.stringify(envVarNames)}\n${
    forwarded.printRcAssignments
  }`
  const result = spawnSync('/bin/sh', ['-c', script], {
    env: {PATH: process.env['PATH'], ...environment},
    encoding: 'utf8'
  })

  return result.stdout
    .split('\n')
    .filter(line => line !== '')
    .sort()
}

describe('ForwardedEnvironment', () => {
  it('forwards CI and the variables GitHub sets', () => {
    const forwarded = new ForwardedEnvironment([])

    expect(
      assignments(forwarded, {CI: 'true', GITHUB_SHA: 'abc', HOMEBREW: 'x'})
    ).toEqual(["CI='true'", "GITHUB_SHA='abc'"])
  })

  it('forwards the variables named by the environment_variables input', () => {
    const forwarded = new ForwardedEnvironment(['FOO', 'BAR'])

    expect(
      assignments(forwarded, {FOO: 'foo', BAR: 'bar', BAZ: 'baz'})
    ).toEqual(["BAR='bar'", "FOO='foo'"])
  })

  it('forwards the variables named in $env_var_names', () => {
    const forwarded = new ForwardedEnvironment([])

    expect(assignments(forwarded, {FOO: 'foo', BAZ: 'baz'}, ' FOO')).toEqual([
      "FOO='foo'"
    ])
  })

  it('quotes values for rc', () => {
    const forwarded = new ForwardedEnvironment(['FOO'])

    expect(assignments(forwarded, {FOO: "it's $x"})).toEqual(["FOO='it''s $x'"])
  })

  it('keeps names from the input out of the shell code', () => {
    const forwarded = new ForwardedEnvironment(['"', '$BAR', 'BAR'])

    expect(assignments(forwarded, {BAR: 'bar'})).toEqual(["BAR='bar'"])
  })

  it('skips names rc cannot assign to', () => {
    const forwarded = new ForwardedEnvironment(['A-B'])

    expect(assignments(forwarded, {'A-B': 'x'})).toEqual([])
  })
})
