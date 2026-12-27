import { base, files, checksum } from '../packages/assets.ts'
import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises'
const piper =
  'https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/en/en_US/lessac/low/'
await mkdir('models', { recursive: true })
for (const [file, size, hash, url = base] of [
  ...files,
  ['tokenizer.json', 3497, '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'],
  [
    'model_fp16.onnx',
    163234740,
    'ba4527a874b42b21e35f468c10d326fdff3c7fc8cac1f85e9eb6c0dfc35c334a',
    base + 'onnx/',
  ],
  [
    'en_US-lessac-low.onnx',
    63201294,
    'f7d01dde371555732c4c314111ac79672b1a5ce2fc19266ab42178fd8df7f375',
    piper,
  ],
  [
    'en_US-lessac-low.onnx.json',
    4882,
    '45754dfdebb3b8661c3fc564713772deec6e064feeb5b4e9594857dc7305193a',
    piper,
  ],
]) {
  if (process.argv.includes('--tokenizer-only') && file !== 'tokenizer.json') continue
  const path = 'models/' + file.split('/').pop()
  try {
    const start = performance.now()
    const cached = await readFile(path).catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
    const response = cached
      ? new Response(cached)
      : await fetch(url + file, { signal: AbortSignal.timeout(240000) })
    if (!response.ok) throw Error('HTTP ' + response.status)
    const data = await response.arrayBuffer()
    const ms = performance.now() - start
    const sha256 = await checksum(data)
    if (data.byteLength !== size || (hash && hash !== sha256)) throw Error('integrity check failed')
    if (!cached) await writeFile(path, new Uint8Array(data))
    const row = { file, size, sha256, url: url + file, cached: !!cached, ms }
    console.log(file, size, Math.round(ms), 'ms', sha256)
    await appendFile('benchmarks/downloads.jsonl', JSON.stringify(row) + '\n')
  } catch (e) {
    console.error(file, e.message, e.cause?.code)
    process.exitCode = 1
  }
}
