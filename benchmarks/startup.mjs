import { chromium } from 'playwright'
import { appendFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import inputs from './inputs.json' with { type: 'json' }

const extension = resolve('dist/extension')
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  args: ['--mute-audio', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
})
const log = `benchmarks/startup-${Date.now()}.jsonl`
try {
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const player = sw.url().replace('background.js', 'index.html')
  const p = await context.newPage()
  p.setDefaultTimeout(90000)
  await p.goto(player)
  // Real asset download in a fresh test extension profile; instrumented text supplied only offline.
  await p.click('#download')
  await p.waitForFunction(
    () => /installed|Could not/.test(document.querySelector('#status').textContent),
    null,
    { timeout: 240000 },
  )
  if (!(await p.textContent('#status')).includes('installed'))
    throw Error('Live extension install failed')
  await context.setOffline(true)
  await p.addInitScript(() => {
    const original = Worker.prototype.postMessage
    // Measure the real packaged worker without changing it or recording its input.
    Worker.prototype.postMessage = function (...args) {
      if (args[0]?.voice && args[0].text === undefined) {
        window.initMs = performance.now()
        this.addEventListener('message', (e) => {
          // Last byte read. The small final configuration file still needs verification.
          if (e.data.progress === 1) window.bytesMs = performance.now()
          if (e.data.ready) window.readyMs = performance.now()
          if (e.data.sound && !window.soundMs) window.soundMs = performance.now()
        })
      } else if (args[0]?.voice && !window.requestMs) {
        window.requestMs = performance.now()
      }
      return original.apply(this, args)
    }
  })
  for (const phase of ['cold', 'warm']) {
    for (let i = 0; i < 10; i++) {
      await p.reload()
      await p.fill('#source', inputs.short)
      if (phase === 'warm') await p.waitForFunction(() => window.readyMs > 0)
      await p.evaluate(() => {
        const audio = document.querySelector('audio')
        const ctx = new AudioContext()
        const source = ctx.createMediaElementSource(audio)
        const meter = ctx.createAnalyser()
        source.connect(meter).connect(ctx.destination)
        const data = new Float32Array(meter.fftSize)
        document.querySelector('#play').addEventListener(
          'click',
          () => {
            const start = performance.now()
            ctx.resume()
            const check = () => {
              meter.getFloatTimeDomainData(data)
              if (data.some((x) => Math.abs(x) > 0.001)) {
                window.metrics = {
                  firstSignalMs: performance.now() - start,
                  pageToClickMs: start,
                  readyMs: window.readyMs,
                  workerAndReadMs: window.bytesMs - window.initMs,
                  modelSetupMs: window.readyMs - window.bytesMs,
                  firstPassageMs: window.soundMs - window.requestMs,
                  outputMs: performance.now() - window.soundMs,
                  isolated: crossOriginIsolated,
                }
              } else requestAnimationFrame(check)
            }
            check()
          },
          { once: true },
        )
      })
      await p.click('#play')
      await p.waitForFunction(() => window.metrics)
      const row = {
        phase,
        i,
        browser: context.browser().version(),
        ...(await p.evaluate(() => window.metrics)),
      }
      for (const [key, value] of Object.entries(row)) {
        if (key.endsWith('Ms') && !(Number.isFinite(value) && value >= 0))
          throw Error(`Missing or invalid timing: ${key}`)
      }
      if (!i) console.log(log, row)
      await appendFile(log, JSON.stringify(row) + '\n')
      await p.click('#stop')
    }
  }
} finally {
  await context.close()
}
