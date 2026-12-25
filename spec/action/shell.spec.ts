import {Shell, toShell, toString} from '../../src/action/shell'

describe('Shell', () => {
  describe('toShell', () => {
    it('converts the name of the Plan 9 shell', () => {
      expect(toShell('rc')).toEqual(Shell.rc)
    })

    it('ignores case', () => {
      expect(toShell('RC')).toEqual(Shell.rc)
    })

    it('returns undefined for an unknown shell', () => {
      expect(toShell('fish')).toBeUndefined()
    })
  })

  describe('toString', () => {
    it('converts the Plan 9 shell to its name', () => {
      expect(toString(Shell.rc)).toEqual('rc')
    })
  })
})
