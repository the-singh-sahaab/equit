import { bundle } from './bundle.mjs'
import { copyFile, cp, readFile, rm, writeFile } from 'node:fs/promises'
import { checksum } from './packages/assets.ts'
const tokenizer = await readFile('models/tokenizer.json')
if (
  (await checksum(Uint8Array.from(tokenizer).buffer)) !==
  '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'
)
  throw Error('Invalid tokenizer')
const app = 'apps/browser-prototype/'
for (const dir of ['web', 'extension']) await rm(`dist/${dir}`, { recursive: true, force: true })
await bundle([app + 'main.ts', 'packages/worker.ts'], 'dist/web')
for (const file of ['index.html', 'style.css', 'icon.svg'])
  await copyFile(app + file, 'dist/web/' + file)
await cp('dist/web', 'dist/extension', { recursive: true })
await cp('apps/chrome-extension', 'dist/extension', { recursive: true })
const panel = 'dist/extension/index.html'
await writeFile(
  panel,
  (await readFile(panel, 'utf8')).replace(
    '</body>',
    '<script type="module" src="sites.js"></script></body>',
  ),
)
