import { InferenceSession, Tensor, env } from 'onnxruntime-web/wasm'
import { phonemize } from 'phonemizer'
import tokenizer from '../models/tokenizer.json'

// One model and one job at a time; split its arithmetic across at most four cores.
env.wasm.numThreads = crossOriginIsolated
  ? Math.max(1, Math.min(4, Math.floor(navigator.hardwareConcurrency / 2)))
  : 1
env.wasm.wasmPaths = new URL('./', import.meta.url).href
env.logLevel = 'error'
export const openModel = (
  bytes: Uint8Array,
  graphOptimizationLevel: 'all' | 'basic' | 'disabled' = 'all',
) => InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel })
export type Model = InferenceSession

export async function piper(session: Model, text: string, dictionary: Record<string, number[]>) {
  const input = [1]
  for (const c of (await phones(text)).normalize('NFD')) {
    if (dictionary[c]) input.push(...dictionary[c], 0)
  }
  if (input.length < 3) throw Error('No speech')
  input.push(2)
  const result = await session.run({
    input: new Tensor('int64', BigInt64Array.from(input, BigInt), [1, input.length]),
    input_lengths: new Tensor('int64', [BigInt(input.length)], [1]),
    scales: new Tensor('float32', [0.667, 1, 0.8], [3]),
  })
  return result['output']!.data as Float32Array
}

const vocab: Record<string, number> = tokenizer.model.vocab
export async function phones(text: string): Promise<string> {
  const parts = text.split(/([;:,.!?—…]+(?:\s*)?)/u)
  for (let i = 0; i < parts.length; i += 2) {
    if (parts[i]?.trim()) parts[i] = (await phonemize(parts[i]!, 'en-us')).join(' ')
  }
  return parts.join('').trim()
}

export async function render(model: Model, style: Float32Array, text: string): Promise<Float32Array> {
  const sounds = (await phones(text))
    .replaceAll('r', 'ɹ')
    .replaceAll('x', 'k')
    .replaceAll('ʲ', 'j')
    .replaceAll('ɬ', 'l')
  const ids = Array.from(sounds, (c) => vocab[c]).filter((i): i is number => i !== undefined)
  if (!ids.length) throw Error('No pronounceable characters')
  // Split overlong phoneme sequences, never truncate model input.
  const segments: Float32Array[] = []
  while (ids.length) {
    let end = Math.min(ids.length, 509)
    if (ids.length > end) {
      const space = ids.lastIndexOf(16, end - 1)
      if (space > 200) end = space + 1
    }
    const input = [0, ...ids.splice(0, end), 0]
    const output = await model.run({
      input_ids: new Tensor('int64', BigInt64Array.from(input, BigInt), [1, input.length]),
      speed: new Tensor('float32', [1], [1]),
      style: new Tensor('float32', style.slice(end * 256, (end + 1) * 256), [1, 256]),
    })
    const samples = output['waveform']?.data
    if (
      !(samples instanceof Float32Array) ||
      !samples.length ||
      !samples.every(Number.isFinite) ||
      !samples.some((x) => Math.abs(x) > 0.001)
    )
      throw Error('Invalid speech')
    segments.push(samples)
  }
  if (segments.length === 1) return segments[0]!
  const joined = new Float32Array(segments.reduce((n, s) => n + s.length, 0))
  let pos = 0
  for (const segment of segments) {
    joined.set(segment, pos)
    pos += segment.length
  }
  return joined
}
