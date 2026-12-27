import { chromium } from 'playwright'
import { serve } from '../server.mjs'
import { cacheName, piperBase, piperFiles, base, files } from '../packages/assets.ts'
import { writeFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const { server, url } = await serve('dist/web', 0, true, true)
const source = '## **Next steps**\nHere is a simple idea, try it today.\n- **You are ready!**'
const result = []
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(120000)
  await page.route(/^https:/, (route) => route.abort())
  // Use only the synthetic fixture. Never request system clipboard access in this test.
  await page.addInitScript((text) => {
    window.reads = 0
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        readText: async () => {
          window.reads++
          return text
        },
      },
    })
  }, source)
  await page.goto(url)
  await page.evaluate(
    async ({ cacheName, models }) => {
      const cache = await caches.open(cacheName)
      for (const [prefix, list] of models) {
        for (const [file] of list) await cache.put(prefix + file, await fetch(file.split('/').pop()))
      }
    },
    {
      cacheName,
      models: [
        [piperBase, piperFiles],
        [base, files],
      ],
    },
  )
  await page.reload()
  await page.click('footer summary')
  for (const voice of ['lessac', 'af_heart', 'af_bella']) {
    if (voice !== 'lessac') await page.selectOption('#voice', voice)
    await page.waitForFunction(() => document.querySelector('#local').textContent.includes('offline'))
    assert.equal(await page.inputValue('#mode'), 'natural')
    assert.equal(await page.evaluate(() => window.reads), result.length)
    await page.evaluate(() => {
      window.phrases = []
      const send = Worker.prototype.postMessage
      Worker.prototype.postMessage = function (...args) {
        if (args[0]?.text) window.phrases.push(args[0].text)
        return send.apply(this, args)
      }
      window.restore = () => (Worker.prototype.postMessage = send)
    })
    await page.click('#clipboardListen')
    await page.waitForFunction(
      () =>
        !document.querySelector('#export').disabled ||
        /failed|Could not/.test(document.querySelector('#status').textContent),
    )
    assert.equal(await page.isEnabled('#export'), true)
    assert.equal(await page.textContent('#original'), source)
    const phrases = await page.evaluate(() => {
      window.restore()
      return window.phrases
    })
    assert.deepEqual(phrases, ['Next steps', "Here's a simple idea, try it today.", "You're ready!"])
    const download = page.waitForEvent('download')
    await page.click('#export')
    const path = `reports/natural-${voice}.wav`
    await (await download).saveAs(path)
    const bytes = await readFile(path)
    const rate = bytes.readUInt32LE(24)
    const duration = (bytes.length - 44) / 2 / rate
    assert.ok(duration > 1)
    result.push({ voice, phrases, rate, duration, path })
    await page.click('#stop')
  }
  console.log(result)
  await writeFile('reports/narration.json', JSON.stringify(result, null, 2))
} finally {
  await browser.close()
  server.close()
}
