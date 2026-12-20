import {Clock} from '../../src/clock'

export class FakeClock implements Clock {
  private time = 0

  now(): number {
    return this.time
  }

  async sleep(milliseconds: number): Promise<void> {
    this.advance(milliseconds)
  }

  advance(milliseconds: number): void {
    this.time += milliseconds
  }
}
