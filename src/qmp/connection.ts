import * as net from 'net'
import * as readline from 'readline'
import type {Duplex} from 'stream'

import {QmpMessage} from './message'

export interface QmpMonitor {
  onMessage(listener: (message: QmpMessage) => void): void
  execute(command: string): void
}

export class QmpConnection implements QmpMonitor {
  private readonly stream: Duplex

  constructor(stream: Duplex) {
    this.stream = stream
  }

  static async accept(socketPath: string): Promise<QmpConnection> {
    return new Promise((resolve, reject) => {
      const server = net.createServer(socket => {
        server.close()
        resolve(new QmpConnection(socket))
      })

      server.once('error', reject)
      server.listen(socketPath)
    })
  }

  onMessage(listener: (message: QmpMessage) => void): void {
    readline
      .createInterface({input: this.stream})
      .on('line', line => listener(QmpMessage.parse(line)))
  }

  execute(command: string): void {
    this.stream.write(`${JSON.stringify({execute: command})}\n`)
  }
}
