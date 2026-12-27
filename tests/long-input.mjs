import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
import { serve } from '../server.mjs'
import { piperFiles, piperBase, cacheName } from '../packages/assets.ts'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const { server, url } = await serve('dist/web', 0, true, true)
try {
  const page = await browser.newPage()
  await page.goto(url)
  await page.evaluate(
    async ({ cacheName, piperFiles, piperBase }) => {
      const cache = await caches.open(cacheName)
      for (const [file] of piperFiles) await cache.put(piperBase + file, await fetch(file))
    },
    { cacheName, piperFiles, piperBase },
  )
  await page.reload()
  await page.waitForFunction(() => !document.querySelector('#play').disabled)
  const result = await page.evaluate(async () => {
    const fixture = 'The reviewers compared two small studies before publishing their findings. '.repeat(
      1000,
    )
    const source = document.querySelector('#source')
    const audio = document.querySelector('audio')
    const play = document.querySelector('#play')
    let frames = 0,
      worstFrameMs = 0,
      last = performance.now()
    function frame() {
      const now = performance.now()
      worstFrameMs = Math.max(worstFrameMs, now - last)
      last = now
      frames++
      if (audio.paused) requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
    const start = performance.now()
    source.value = fixture
    source.dispatchEvent(new Event('input'))
    const imported = performance.now()
    play.click()
    const prepared = performance.now()
    await new Promise((resolve, reject) => {
      audio.addEventListener('playing', resolve, { once: true })
      setTimeout(() => reject(Error('Audio start timeout')), 60000)
    })
    return {
      words: document.querySelector('#count').textContent,
      preserved: document.querySelector('#original').textContent === fixture,
      importMs: imported - start,
      prepareMs: prepared - imported,
      firstPlayingMs: performance.now() - imported,
      frames,
      worstFrameMs,
    }
  })
  await page.click('#stop')
  await writeFile('reports/long-input.json', JSON.stringify(result, null, 2))
  console.log(result)
  assert.equal(result.words, '10000 words')
  assert.ok(result.preserved && result.frames > 0)
} finally {
  await browser.close()
  server.close()
}
