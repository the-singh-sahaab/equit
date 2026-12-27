import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { resolve } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { serve } from '../server.mjs'
import { base, files, piperBase, piperFiles } from '../packages/assets.ts'
const allowed = new Map([
  ...files.map(([f]) => [base + f, f]),
  ...piperFiles.map(([f]) => [piperBase + f, f]),
])
const dir = 'reports'
await mkdir(dir, { recursive: true })
const { server, url } = await serve('dist/web')
const extension = resolve('dist/extension')
const report = []
try {
  for (const kind of process.argv.length > 2 ? process.argv.slice(2) : ['web', 'extension']) {
    const ext = kind === 'extension'
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [
        '--mute-audio',
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
      ],
    })
    try {
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
      const panel =
        new URL(worker.url()).origin.replace(
          'null',
          'chrome-extension://' + new URL(worker.url()).hostname,
        ) + '/index.html'
      const page = await context.newPage()
      page.setDefaultTimeout(45000)
      const errors = [],
        network = []
      page.on('pageerror', (e) => {
        errors.push(e.message.slice(0, 120))
        console.log(errors.at(-1))
      })
      page.on('console', (m) => {
        if (m.type() === 'error') console.log(m.text().slice(0, 140))
      })
      page.on('worker', (w) => w.on('close', () => {}))
      let action = 'deny'
      await context.route(/^https:/, async (route) => {
        const req = route.request(),
          file = allowed.get(req.url())
        if (!file || req.method() !== 'GET' || req.postData()) {
          errors.push('Unexpected request')
          return route.abort()
        }
        network.push(file)
        if (action === 'corrupt')
          return route.fulfill({ body: 'broken', headers: { 'Access-Control-Allow-Origin': '*' } })
        if (action !== 'install') return route.abort()
        await route.fulfill({
          path: 'models/' + file.split('/').pop(),
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      })
      await page.goto(ext ? panel : url)
      const isolated = await page.evaluate(() => crossOriginIsolated)
      const click = (id) => page.locator('#' + id).click()
      const status = async (re) => {
        await page.waitForFunction(
          (pattern) => new RegExp(pattern).test(document.querySelector('#status').textContent),
          re + '|could not|Could not|failed|blocked',
        )
        const message = await page.locator('#status').textContent()
        assert.match(message, new RegExp(re))
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.screenshot({ path: `${dir}/${kind}-empty.png`, fullPage: true })
      assert.equal(network.length, 0)
      await click('download')
      await status('Could not')
      action = 'corrupt'
      await click('download')
      await status('Could not')
      action = 'install'
      await page.evaluate(() => {
        document.querySelector('#download').click()
        document.querySelector('#cancel').click()
      })
      await status('Cancelled')
      await click('download')
      await status('Voice installed')
      console.log(kind, 'verified files installed')
      await click('play')
      await status('Paste')
      action = 'deny'
      const before = network.length
      if (ext) {
        await context.setOffline(true)
        await page.reload()
      }
      const text =
        '# Review\nWe can start listening while the next paragraph is still being prepared.\n# More\n' +
        'Research requires repeatable trials. '.repeat(1250) +
        '\n<img src=x onerror=alert()> DUMMY_SECRET'
      await page.fill('#source', text)
      const started = Date.now()
      await click('play')
      await status('Playing')
      const first = Date.now() - started
      assert.equal(await page.locator('#export').isDisabled(), true)
      await click('play')
      await status('Paused')
      await page.selectOption('#rate', '2')
      assert.deepEqual(
        await page.locator('audio').evaluate((a) => [a.paused, a.preservesPitch, a.playbackRate]),
        [true, true, 2],
      )
      assert.equal(await page.locator('#original').textContent(), text)
      assert.equal(await page.locator('#original img').count(), 0)
      assert.equal(
        await page.evaluate(() => JSON.stringify(localStorage).includes('DUMMY_SECRET')),
        false,
      )
      console.log(kind, 'first playback', first, 'ms')
      if (ext) {
        const cdp = await context.newCDPSession(page)
        await cdp.send('ServiceWorker.enable')
        await cdp.send('ServiceWorker.stopAllWorkers')
        assert.equal(await page.locator('#play').textContent(), 'Resume')
      }
      const seek = async (seconds) =>
        page.locator('#seek').evaluate((s, t) => {
          s.value = t
          s.dispatchEvent(new Event('change'))
        }, seconds)
      await seek(300)
      await seek(600)
      await seek(900)
      await page.waitForFunction(() => document.querySelector('audio').readyState >= 2)
      assert.ok(await page.locator('audio').evaluate((a) => a.paused))
      await click('play')
      await status('Playing')
      await click('prevCh')
      await click('stop')
      assert.ok(await page.locator('audio').evaluate((a) => a.paused && !a.hasAttribute('src')))
      assert.equal(network.length, before)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.screenshot({ path: `${dir}/${kind}-desktop.png`, fullPage: true })
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      await page.keyboard.press('Tab')
      assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible')))
      const violations = ext
        ? []
        : (await new AxeBuilder({ page }).analyze()).violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target),
          ])
      await page.locator('footer summary').click()
      await page.check('#remember')
      assert.ok(await page.evaluate(() => localStorage.getItem('echo.resume')?.includes('DUMMY_SECRET')))
      await click('erase')
      await status('Local data cleared')
      assert.equal(await page.evaluate(() => localStorage.length), 0)
      assert.equal(
        await page.evaluate(async () => (await (await caches.open('echo-models-v1')).keys()).length),
        0,
      )
      report.push({
        kind,
        browser: context.browser()?.version(),
        isolated,
        first,
        network,
        errors,
        violations,
      })
      console.log(report.at(-1))
      await writeFile('reports/browser.json', JSON.stringify(report, null, 2))
      assert.deepEqual(errors, [])
      assert.deepEqual(violations, [])
    } finally {
      await context.close()
    }
  }
} finally {
  server.close()
}
