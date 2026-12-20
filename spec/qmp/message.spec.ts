import {QmpMessage} from '../../src/qmp/message'

describe('QmpMessage', () => {
  describe('stopsVmForLackOfSpace', () => {
    const blockIoError = (data: {nospace: boolean; action: string}) =>
      new QmpMessage({
        event: 'BLOCK_IO_ERROR',
        data: {
          device: 'drive0',
          'node-name': '#block121',
          reason: 'No space left on device',
          operation: 'write',
          ...data
        }
      })

    it('is true when the host had no space left and the VM was stopped', () => {
      const message = blockIoError({nospace: true, action: 'stop'})

      expect(message.stopsVmForLackOfSpace).toBeTrue()
    })

    it('is false when the error was reported to the guest', () => {
      const message = blockIoError({nospace: true, action: 'report'})

      expect(message.stopsVmForLackOfSpace).toBeFalse()
    })

    it('is false for an I/O error other than running out of space', () => {
      const message = blockIoError({nospace: false, action: 'stop'})

      expect(message.stopsVmForLackOfSpace).toBeFalse()
    })

    it('is false for any other event', () => {
      const message = new QmpMessage({event: 'STOP'})

      expect(message.stopsVmForLackOfSpace).toBeFalse()
    })

    it('is false for a message that is not an event', () => {
      const message = new QmpMessage({return: {}})

      expect(message.stopsVmForLackOfSpace).toBeFalse()
    })
  })
})
