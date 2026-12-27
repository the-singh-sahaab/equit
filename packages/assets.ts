export const revision = '1939ad2a8e416c0acfeecc08a694d14ef25f2231'
export const base = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/${revision}/`
export const files = [
  [
    'onnx/model_quantized.onnx',
    92361116,
    'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
  ],
  ['voices/af_heart.bin', 522240, 'd583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b'],
  ['voices/af_bella.bin', 522240, 'f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b'],
] as const
export const piperBase =
  'https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/en/en_US/lessac/low/'
export const piperFiles = [
  [
    'en_US-lessac-low.onnx',
    63201294,
    'f7d01dde371555732c4c314111ac79672b1a5ce2fc19266ab42178fd8df7f375',
  ],
  [
    'en_US-lessac-low.onnx.json',
    4882,
    '45754dfdebb3b8661c3fc564713772deec6e064feeb5b4e9594857dc7305193a',
  ],
] as const
export type Voice = 'af_bella' | 'af_heart' | 'lessac'
export const assets = (voice: Voice) => (voice === 'lessac' ? piperFiles : files)
export const host = (voice: Voice) => (voice === 'lessac' ? piperBase : base)
export const cacheName = 'echo-models-v1'
export async function checksum(data: ArrayBuffer): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
