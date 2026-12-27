import { chromium } from 'playwright'
import { serve } from '../server.mjs'
import { piperFiles, piperBase, cacheName } from '../packages/assets.ts'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const { server, url } = await serve('dist/web', 0, true, true)
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  const external = []
  await context.route(/^https:/, (route) => {
    external.push(route.request().method())
    return route.abort()
  })
  page.setDefaultTimeout(75000)
  await page.goto(url)
  await page.evaluate(
    async ({ cacheName, piperFiles, piperBase }) => {
      const cache = await caches.open(cacheName)
      for (const [file] of piperFiles) await cache.put(piperBase + file, await fetch(file))
    },
    { cacheName, piperFiles, piperBase },
  )
  await page.reload()
  const text =
    '# Introduction\nOne short sentence. Another short sentence.\n# Details\nThe final paragraph.'
  await page.fill('#source', text)
  const click = (id) => page.click('#' + id)
  const playing = () =>
    page.waitForFunction(
      () => !document.querySelector('audio').paused && document.querySelector('audio').currentTime > 0,
    )
  const passage = () => page.textContent('#passage')
  const paused = () => page.locator('audio').evaluate((a) => a.paused)
  await click('play')
  await playing()
  await click('play')
  assert.ok(await paused())
  const original = await page.locator('audio').evaluate((a) => a.src)
  const rates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]
  for (const rate of rates) {
    await page.selectOption('#rate', String(rate))
    const actual = await page.locator('audio').evaluate((a) => [a.playbackRate, a.preservesPitch, a.src])
    assert.deepEqual(actual, [rate, true, original])
  }
  await page.locator('#volume').evaluate((el) => {
    el.value = '0.4'
    el.dispatchEvent(new Event('input'))
  })
  assert.equal(await page.locator('audio').evaluate((a) => a.volume), 0.4)
  await click('next')
  assert.match(await passage(), /One short sentence/)
  await click('prev')
  assert.match(await passage(), /Introduction/)
  await click('nextCh')
  assert.match(await passage(), /Details/)
  await click('prevCh')
  assert.match(await passage(), /Introduction/)
  await click('forward')
  assert.ok(Number(await page.inputValue('#seek')) > 0)
  await click('back')
  assert.ok(await paused())
  await click('nextCh')
  await page.click('footer summary')
  await page.check('#remember')
  await page.reload()
  assert.equal(await page.inputValue('#source'), '')
  await page.click('footer summary')
  await click('restore')
  assert.equal(await page.inputValue('#source'), text)
  assert.match(await passage(), /Details/)
  assert.ok(await paused())
  await page.uncheck('#remember')
  assert.equal(await page.evaluate(() => localStorage.getItem('echo.resume')), null)
  await page.fill('#source', 'One test sentence.')
  await click('play')
  await page.waitForFunction(() => document.querySelector('#play').textContent === 'Replay')
  await click('play')
  await playing()
  await click('stop')
  await click('erase')
  assert.equal(await page.inputValue('#source'), '')
  assert.deepEqual(external, [])
  const report = {
    browser: browser.version(),
    rates,
    volume: 0.4,
    sentence: true,
    chapters: true,
    skips: true,
    restored: true,
    replay: true,
    external,
  }
  await writeFile('reports/controls.json', JSON.stringify(report, null, 2))
  console.log(report)
} finally {
  await browser.close()
  server.close()
}
