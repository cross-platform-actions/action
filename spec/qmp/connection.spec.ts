import * as fs from 'fs'
import * as net from 'net'
import * as os from 'os'
import * as path from 'path'
import * as readline from 'readline'

import {QmpConnection} from '../../src/qmp/connection'
import {QmpMessage} from '../../src/qmp/message'

describe('QmpConnection', () => {
  let qemu: net.Socket
  let connection: QmpConnection

  beforeEach(async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cpa-qmp-'))
    const socketPath = path.join(directory, 'qmp.sock')
    const accepted = QmpConnection.accept(socketPath)
    qemu = net.createConnection(socketPath)
    connection = await accepted
  })

  afterEach(() => qemu.destroy())

  const receive = async (count: number): Promise<QmpMessage[]> =>
    new Promise(resolve => {
      const messages: QmpMessage[] = []

      connection.onMessage(message => {
        messages.push(message)
        if (messages.length === count) resolve(messages)
      })
    })

  it('passes on each message QEMU sends', async () => {
    const received = receive(2)
    const greeting = {QMP: {version: {}, capabilities: ['oob']}}
    const event = {
      event: 'BLOCK_IO_ERROR',
      data: {device: 'drive0', nospace: true, action: 'stop'}
    }

    qemu.write(`${JSON.stringify(greeting)}\r\n${JSON.stringify(event)}\r\n`)
    const messages = await received

    expect(messages.map(m => m.stopsVmForLackOfSpace)).toEqual([false, true])
  })

  it('sends commands to QEMU', async () => {
    const line = new Promise<string>(resolve =>
      readline.createInterface({input: qemu}).once('line', resolve)
    )

    connection.execute('quit')

    expect(JSON.parse(await line)).toEqual({execute: 'quit'})
  })
})
