import {SharedWorkspace} from '../../src/transports/shared_workspace'

describe('SharedWorkspace', () => {
  const workspace = new SharedWorkspace('/home/runner/work')

  it("binds the runner's directory to the same path in the guest", () => {
    expect(workspace.rcCommands('/home/runner/work/repo/repo')).toEqual([
      "mkdir -p $home/cpa/root^'/home/runner/work'",
      "bind -a $home/cpa/root^'/' '/'",
      "bind -a $home/cpa/root^'/home' '/home'",
      "bind -a $home/cpa/root^'/home/runner' '/home/runner'",
      "bind -c '/mnt/term/root/home/runner/work' '/home/runner/work'",
      "cd '/home/runner/work/repo/repo'"
    ])
  })

  it('quotes paths for rc', () => {
    const quoted = new SharedWorkspace("/home/o'brien")

    expect(quoted.rcCommands("/home/o'brien/a")).toContain(
      "cd '/home/o''brien/a'"
    )
  })
})
