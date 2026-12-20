export interface QmpMessageData {
  event?: string
  data?: {
    nospace?: boolean
    action?: string
    [field: string]: unknown
  }
  return?: unknown
}

export class QmpMessage {
  private readonly data: QmpMessageData

  constructor(data: QmpMessageData) {
    this.data = data
  }

  static parse(line: string): QmpMessage {
    return new QmpMessage(JSON.parse(line))
  }

  get stopsVmForLackOfSpace(): boolean {
    return (
      this.data.event === 'BLOCK_IO_ERROR' &&
      this.data.data?.nospace === true &&
      this.data.data.action === 'stop'
    )
  }
}
