import { load } from './load.ts'
import type { Voice } from './assets.ts'
import { openModel, piper, render, type Model } from './speech.ts'
import { wav } from './wav.ts'
let session: Model
let style: Float32Array
let dictionary: Record<string, number[]>
onmessage = async ({ data }: { data: { voice: Voice; text?: string } }) => {
  const { voice, text } = data
  try {
    if (text === undefined) {
      const loaded = await load(voice, (progress) => postMessage({ progress }))
      if (voice === 'lessac') dictionary = JSON.parse(new TextDecoder().decode(loaded[1])).phoneme_id_map
      else style = new Float32Array(loaded[voice === 'af_heart' ? 1 : 2]!)
      session = await openModel(new Uint8Array(loaded[0]!))
      postMessage({ ready: true })
      return
    }
    const parts: Float32Array[] = []
    for (const piece of text.match(/.{1,240}(?:\s|$)|.{1,240}/gu) ?? []) {
      if (piece.trim())
        parts.push(
          voice === 'lessac'
            ? await piper(session, piece, dictionary)
            : await render(session, style, piece),
        )
    }
    const samples = new Float32Array(parts.reduce((n, a) => n + a.length, 0))
    let start = 0
    for (const a of parts) {
      samples.set(a, start)
      start += a.length
    }
    postMessage({ sound: wav(samples, voice === 'lessac' ? 16000 : 24000) })
  } catch {
    postMessage({ failure: text === undefined ? 'install' : 'speech' })
  }
}
