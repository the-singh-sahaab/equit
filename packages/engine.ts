import type { Voice } from './assets.ts'
import type { Sound } from './scheduler.ts'
export class SpeechError extends Error {
  declare code: 'install' | 'speech' | 'cancel' | 'worker'
  constructor(code: SpeechError['code']) {
    super(code)
    this.code = code
  }
}
export class LocalEngine {
  private worker: Worker | undefined
  private reject?: (err: Error) => void
  private voice: Voice = 'lessac'
  listVoices() {
    return ['lessac', 'af_heart', 'af_bella'] as const
  }
  capabilities() {
    return { channels: 1, rate: this.voice === 'lessac' ? 16000 : 24000, local: true }
  }
  private request(text?: string, progress?: (p: number) => void) {
    return new Promise<Sound>((resolve, reject) => {
      const w = this.worker
      if (!w || this.reject) throw new SpeechError('worker')
      this.reject = reject
      w.onerror = (e) => {
        e.preventDefault()
        if (this.worker !== w) return
        this.reject = undefined
        reject(new SpeechError('worker'))
      }
      w.onmessage = ({ data }) => {
        if (this.worker !== w) return
        if (typeof data.progress === 'number') {
          progress?.(data.progress)
          return
        }
        this.reject = undefined
        if (data.failure) reject(new SpeechError(data.failure))
        else resolve(data.sound)
      }
      w.postMessage({ text, voice: this.voice })
    })
  }
  async initialize(voice: Voice, progress: (p: number) => void) {
    this.dispose()
    this.voice = voice
    this.worker = new Worker('./worker.js', { type: 'module' })
    await this.request(undefined, progress)
  }
  synthesize(text: string, signal: AbortSignal) {
    signal.throwIfAborted()
    const cancel = () => this.dispose()
    signal.addEventListener('abort', cancel, { once: true })
    return this.request(text).finally(() => signal.removeEventListener('abort', cancel))
  }
  dispose() {
    this.worker?.terminate()
    this.worker = undefined
    this.reject?.(new SpeechError('cancel'))
    this.reject = undefined
  }
}
