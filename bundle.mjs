import { mkdir, copyFile } from 'node:fs/promises'
import { build } from 'esbuild'
export async function bundle(entryPoints, outdir) {
  await mkdir(outdir, { recursive: true })
  for (const ext of ['mjs', 'wasm']) {
    const name = 'ort-wasm-simd-threaded.' + ext
    await copyFile('node_modules/onnxruntime-web/dist/' + name, outdir + '/' + name)
  }
  await build({
    entryPoints,
    entryNames: '[name]',
    outdir,
    bundle: true,
    format: 'esm',
    target: 'chrome120',
    minify: true,
    external: ['node:*'],
  })
}
