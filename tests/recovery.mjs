import { chromium } from 'playwright'
import { serve } from '../server.mjs'
import { cacheName, piperBase, piperFiles } from '../packages/assets.ts'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const { server, url } = await serve('dist/web', 0, true, true)
try {
  const context = await browser.newContext()
  await context.route(/^https:/, (route) => route.abort())
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const saved = {
    version: 1,
    source: 'Saved with a different voice.',
    id: 'v1:0',
    offset: 0,
    mode: 'full',
    voice: 'af_heart',
  }
  await page.goto(url)
  await page.evaluate(
    async ({ cacheName, piperFiles, piperBase, saved }) => {
      const cache = await caches.open(cacheName)
      for (const [file] of piperFiles) await cache.put(piperBase + file, await fetch(file))
      localStorage.setItem('echo.resume', JSON.stringify(saved))
    },
    { cacheName, piperFiles, piperBase, saved },
  )
  // Count worker lifetimes without reading messages or replacing inference.
  await page.addInitScript(() => {
    const active = new Set()
    window.activeWorkers = () => active.size
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        active.add(this)
      }
      terminate() {
        active.delete(this)
        super.terminate()
      }
    }
  })
  await page.reload()
  await page.waitForFunction(() => window.activeWorkers() === 1)
  await page.click('footer summary')
  await page.click('#restore')
  assert.equal(await page.inputValue('#voice'), saved.voice)
  assert.equal(await page.inputValue('#source'), saved.source)
  assert.equal(await page.evaluate(() => window.activeWorkers()), 0, 'old voice still warming')
  await page.selectOption('#voice', 'lessac')
  await page.waitForFunction(() => window.activeWorkers() === 1)
  await page.uncheck('#remember')
  await page.selectOption('#rate', '2')
  const second = await context.newPage()
  await second.goto(url)
  await second.click('footer summary')
  await second.click('#erase')
  await page.waitForFunction(() => document.querySelector('#source').value === '')
  assert.equal(await page.evaluate(() => window.activeWorkers()), 0)
  assert.equal(await page.inputValue('#rate'), '1')
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  await page.evaluate(
    async ({ cacheName, piperFiles, piperBase }) => {
      const cache = await caches.open(cacheName)
      const [[model], [config, size]] = piperFiles
      await cache.put(piperBase + model, await fetch(model))
      await cache.put(piperBase + config, new Response(new Uint8Array(size + 1)))
    },
    { cacheName, piperFiles, piperBase },
  )
  // Entering text rechecks the cache without prewarming, so Listen triggers the failed read.
  await page.fill('#source', 'Keep this text for retry.')
  await page.click('#play')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Could not'))
  await page.locator('#download').waitFor()
  assert.equal(await page.inputValue('#source'), 'Keep this text for retry.')
  const keys = await page.evaluate(
    async (name) => (await (await caches.open(name)).keys()).map((r) => r.url),
    cacheName,
  )
  assert.deepEqual(keys, [piperBase + piperFiles[0][0]])
  await page.evaluate(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied', 'SecurityError')
      },
    })
  })
  await page.click('#erase')
  await page.waitForFunction(() =>
    document.querySelector('#status').textContent.includes('Unable to clear all storage'),
  )
  assert.equal(await page.inputValue('#source'), '')
  assert.equal(
    await page.evaluate(async (name) => (await (await caches.open(name)).keys()).length, cacheName),
    0,
  )
  assert.deepEqual(errors, [])
  const result = {
    browser: browser.version(),
    restoreReleasedVoice: true,
    crossTabErase: true,
    oversizedCacheRecovery: true,
    storageDenied: true,
    errors,
  }
  await writeFile('reports/recovery.json', JSON.stringify(result, null, 2))
  console.log(result)
} finally {
  await browser.close()
  server.close()
}
