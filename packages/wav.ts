export function wav(samples: Float32Array, rate: number) {
  if (!samples.length || !samples.every(Number.isFinite) || !samples.some((x) => Math.abs(x) > 0.001))
    throw Error('Invalid audio')
  const data = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(data)
  const label = (index: number, name: string) =>
    [...name].forEach((c, i) => view.setUint8(index + i, c.charCodeAt(0)))
  label(0, 'RIFF')
  label(8, 'WAVEfmt ')
  label(36, 'data')
  for (const [k, v] of [
    [4, data.byteLength - 8],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, data.byteLength - 44],
  ] as const)
    view.setUint32(k, v, true)
  for (const [k, v] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ] as const)
    view.setUint16(k, v, true)
  samples.forEach((v, i) => view.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, v)) * 32767, true))
  return { blob: new Blob([data], { type: 'audio/wav' }), seconds: samples.length / rate }
}
export async function joinWav(parts: Blob[]) {
  const header = await parts[0]!.slice(0, 44).arrayBuffer()
  const view = new DataView(header)
  const size = parts.reduce((n, b) => n + b.size - 44, 0)
  view.setUint32(4, size + 36, true)
  view.setUint32(40, size, true)
  return new Blob([header, ...parts.map((b) => b.slice(44))], { type: 'audio/wav' })
}
