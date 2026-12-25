import {Drawterm} from '../../src/transports/drawterm'

describe('Drawterm', () => {
  const drawterm = new Drawterm({
    path: '/resources/drawterm',
    rcpuPort: 17019,
    authPort: 10567,
    user: 'runner',
    password: 'runner123'
  })

  it('runs a command headless as the user, against the forwarded ports', () => {
    expect(drawterm.commandLine("'ls'")).toEqual(
      "env PASS='runner123' '/resources/drawterm' -G " +
        "-h 'tcp!127.0.0.1!17019' -a 'tcp!127.0.0.1!10567' -u 'runner' " +
        "-c 'ls'"
    )
  })
})
