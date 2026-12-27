import { phonemize } from 'phonemizer'
import inputs from './inputs.json' with { type: 'json' }
import config from '../models/en_US-lessac-low.onnx.json' with { type: 'json' }
import { mkdir, copyFile, writeFile } from 'node:fs/promises'
const dir = 'apps/android/app/build/benchmark-assets/'
await mkdir(dir, { recursive: true })
const ids = [1]
for (const c of ((await phonemize(inputs.short, 'en-us')).join(' ') + '.').normalize('NFD')) {
  const mapped = config.phoneme_id_map[c]
  if (mapped) ids.push(...mapped, 0)
}
ids.push(2)
await writeFile(dir + 'input.txt', ids.join(','))
await copyFile('models/en_US-lessac-low.onnx', dir + 'piper.onnx')
