import { openModel, render, piper, type Model } from '../packages/speech.ts'
import { env } from 'onnxruntime-web/wasm'

const threads = (window as Window & { benchmarkThreads?: number }).benchmarkThreads ?? 1
if (threads > 1 && !crossOriginIsolated) throw Error('Isolation required')
env.wasm.numThreads = threads

let model: Model | undefined
let style: Float32Array
let dictionary: Record<string, number[]>
async function load(file: string) {
  const response = await fetch(file)
  if (!response.ok) throw Error('Missing ' + file)
  return response.arrayBuffer()
}
async function measure([engine, text, cold]: [string, string, boolean]) {
  const alt = engine === 'piper'
  if (cold && model) {
    await model.release()
    model = undefined
  }
  const t = performance.now()
  if (!model) {
    if (alt) dictionary = (await (await fetch('en_US-lessac-low.onnx.json')).json()).phoneme_id_map
    else style = new Float32Array(await load('af_heart.bin'))
    model = await openModel(
      new Uint8Array(await load(alt ? 'en_US-lessac-low.onnx' : `model_${engine}.onnx`)),
      (window as Window & { optimization?: 'basic' | 'disabled' | 'all' }).optimization,
    )
  }
  const s = performance.now()
  const samples = alt ? await piper(model, text, dictionary) : await render(model, style, text)
  const ms = performance.now() - s
  const rate = alt ? 16000 : 24000
  const seconds = samples.length / rate
  if (!samples.some((x) => Math.abs(x) > 0.001) || !samples.every(Number.isFinite))
    throw Error('Bad output')
  return { ms, seconds, rtf: ms / 1000 / seconds, loadMs: s - t, bytes: samples.byteLength, rate }
}
Object.assign(window, { measure })
