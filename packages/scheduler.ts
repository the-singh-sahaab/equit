import { AudioCache } from './core.ts'
export type Sound = { blob: Blob; seconds: number }
export class Scheduler {
  cache = new AudioCache()
  measured = new Set<number>()
  lengths: number[]
  private current = 0
  private generation = 0
  private rate = 1
  private active = false
  private busy = false
  private synth: (i: number) => Promise<Sound>
  private ready: (i: number, rtf: number) => void
  private failure: () => void
  constructor(
    lengths: number[],
    synth: (i: number) => Promise<Sound>,
    ready: (i: number, rtf: number) => void,
    failure: () => void,
  ) {
    this.lengths = lengths
    this.synth = synth
    this.ready = ready
    this.failure = failure
  }
  want(index: number, rate: number) {
    // Advancing through already buffered audio keeps useful lookahead in flight.
    if (index !== this.current && !(index === this.current + 1 && this.cache.get(index)))
      this.generation++
    this.current = index
    this.rate = rate
    this.active = true
    void this.pump()
  }
  stop() {
    this.active = false
    this.generation++
    this.cache.clear()
  }
  private async pump() {
    if (this.busy || !this.active) return
    let ahead = 0,
      i = this.current
    while (this.cache.get(i)) ahead += this.lengths[i++]!
    if (ahead >= Math.min(40, 20 * this.rate + 10) || i >= this.lengths.length) return
    this.busy = true
    const token = this.generation,
      start = performance.now()
    try {
      const sound = await this.synth(i)
      if (!this.active || (token !== this.generation && i !== this.current)) return
      this.cache.put(i, sound.blob, this.current)
      this.lengths[i] = sound.seconds
      this.measured.add(i)
      this.ready(i, (performance.now() - start) / 1000 / sound.seconds)
    } catch {
      if (token === this.generation) {
        this.active = false
        this.failure()
      }
    } finally {
      this.busy = false
      void this.pump()
    }
  }
}
