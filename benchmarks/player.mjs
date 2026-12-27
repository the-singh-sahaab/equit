import { chromium } from 'playwright'
import { serve } from '../server.mjs'
import { appendFile } from 'node:fs/promises'
import { piperFiles, piperBase } from '../packages/assets.ts'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--mute-audio', '--disable-background-timer-throttling'],
})
const { server, url } = await serve('dist/web')
const soak = process.argv.includes('--soak')
const log = `benchmarks/${soak ? 'soak' : 'seek'}-${Date.now()}.jsonl`
const record = async (data) => {
  if (!data.minute || data.minute === 30) console.log(data)
  await appendFile(log, JSON.stringify(data) + '\n')
}
try {
  const p = await browser.newPage()
  await p.route(/^https:/, (route) => {
    const name = piperFiles.find(([f]) => route.request().url() === piperBase + f)?.[0]
    return name
      ? route.fulfill({ path: 'models/' + name, headers: { 'Access-Control-Allow-Origin': '*' } })
      : route.abort()
  })
  await p.goto(url)
  await p.click('#download')
  await p.waitForFunction(() => document.querySelector('#local').textContent.includes('offline'), null, {
    timeout: 90000,
  })
  const sample = 'The research team records the temperature of each sample and compares the results. '
  await p.fill('#source', sample.repeat(soak ? 1400 : 200))
  if (soak) await p.selectOption('#rate', '2')
  await p.evaluate(() => {
    const a = document.querySelector('audio')
    window.stats = {
      plays: 0,
      waiting: 0,
      gaps: 0,
      gapMs: 0,
      completed: 0,
      wrongRate: 0,
      isolated: crossOriginIsolated,
    }
    // Measure worker round trips without storing the source, audio or message payloads.
    const original = Worker.prototype.postMessage
    let renderMs = 0
    let renderedSeconds = 0
    let renders = 0
    Worker.prototype.postMessage = function (...args) {
      if (typeof args[0]?.text === 'string') {
        const start = performance.now()
        this.addEventListener(
          'message',
          ({ data }) => {
            if (!data.sound) return
            renderMs += performance.now() - start
            renderedSeconds += data.sound.seconds
            stats.renders = ++renders
            stats.renderMs = renderMs
            stats.renderedSeconds = renderedSeconds
            stats.rtf = renderMs / (1000 * renderedSeconds)
          },
          { once: true },
        )
      }
      return original.apply(this, args)
    }
    let ended
    a.addEventListener('ended', () => {
      ended = performance.now()
      stats.completed += a.duration
    })
    a.addEventListener('waiting', () => stats.waiting++)
    a.addEventListener('playing', () => {
      if (a.playbackRate !== Number(document.querySelector('#rate').value)) stats.wrongRate++
      stats.plays++
      if (ended && performance.now() - ended > 250) {
        stats.gaps++
        stats.gapMs += performance.now() - ended
      }
      ended = 0
    })
  })
  const first = Date.now()
  await p.click('#play')
  await p.waitForFunction(() => stats.plays > 0, null, { timeout: 120000 })
  await record({ browser: browser.version(), firstPlayingMs: Date.now() - first, log })
  if (soak) {
    const start = Date.now()
    for (let i = 1; i <= 30; i++) {
      await p.waitForFunction((t) => Date.now() >= t, start + i * 60000, {
        timeout: 90000,
        polling: 1000,
      })
      const state = await p.evaluate(() => ({
        ...stats,
        rate: document.querySelector('audio').playbackRate,
        status: document.querySelector('#status').textContent,
      }))
      await record({ minute: i, elapsed: Date.now() - start, ...state })
      if (/failed|end of/i.test(state.status)) throw Error('Playback stopped')
      if (!Number.isFinite(state.rtf) || state.rtf <= 0) throw Error('Missing synthesis measurements')
    }
  } else {
    for (const cached of [true, false]) {
      for (let i = 0; i < 10; i++) {
        const row = await p.evaluate(
          ([cached, i]) =>
            new Promise((resolve, reject) => {
              const a = document.querySelector('audio'),
                s = document.querySelector('#seek')
              const timeout = setTimeout(() => reject(Error('Seek timed out')), 90000)
              a.addEventListener(
                'playing',
                () => {
                  clearTimeout(timeout)
                  resolve({ ms: performance.now() - start, offset: a.currentTime, buffering })
                },
                { once: true },
              )
              s.value = String(cached ? 0.25 : 60 * (i + 1))
              const start = performance.now()
              s.dispatchEvent(new Event('change'))
              const buffering = document.querySelector('#status').textContent.startsWith('Buffering')
            }),
          [cached, i],
        )
        await record({ cached, i, ...row })
      }
    }
  }
  await p.click('#stop')
} finally {
  await browser.close()
  server.close()
}
