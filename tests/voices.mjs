import { chromium } from 'playwright'
import { serve } from '../server.mjs'
import { files, base, cacheName } from '../packages/assets.ts'
import { writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const { server, url } = await serve('dist/web', 0, true)
const output = []
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(150000)
  await p.route(/^https:/, (route) => route.abort())
  await p.goto(url)
  await p.evaluate(
    async ({ files, base, cacheName }) => {
      const cache = await caches.open(cacheName)
      for (const [file] of files) await cache.put(base + file, await fetch(file.split('/').pop()))
    },
    { files, base, cacheName },
  )
  await p.fill('#source', 'The test uses a local voice.')
  await p.selectOption('#voice', 'af_heart')
  await p.waitForFunction(() => document.querySelector('#local').textContent.includes('offline'))
  for (const name of ['af_heart', 'af_bella']) {
    await p.selectOption('#voice', name)
    await p.click('#play')
    await p.waitForFunction(() =>
      /Playing|failed|Could not/.test(document.querySelector('#status').textContent),
    )
    assert.match(await p.textContent('#status'), /Playing/)
    await p.click('#play')
    if (name === 'af_heart') await p.click('footer summary')
    const saved = p.waitForEvent('download')
    await p.click('#export')
    const file = await saved
    await file.saveAs(`models/${name}-sample.wav`)
    const bytes = await readFile(await file.path())
    const audio = {
      rate: bytes.readUInt32LE(24),
      duration: await p.locator('audio').evaluate((a) => a.duration),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }
    assert.equal(audio.rate, 24000)
    assert.ok(audio.duration > 0)
    output.push({ name, ...audio })
    await p.selectOption('#mode', name === 'af_heart' ? 'smart' : 'full')
    assert.ok(await p.locator('audio').evaluate((a) => a.paused && !a.hasAttribute('src')))
  }
  console.log(output)
  assert.notEqual(output[0].sha256, output[1].sha256)
  await writeFile('reports/voices.json', JSON.stringify(output, null, 2))
} finally {
  await browser.close()
  server.close()
}
