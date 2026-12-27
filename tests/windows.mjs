import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, writeFile, readFile, watch } from 'node:fs/promises'
import { resolve, join, basename } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

// Use a clean test profile, never attach to an existing browser or inspect the user's clipboard.
const profile = await mkdtemp(join(tmpdir(), 'opencode', 'echo-webview-'))
const dataFolder = join(profile, 'EBWebView')
await mkdir(dataFolder)
const events = watch(dataFolder, { signal: AbortSignal.timeout(20000), maxQueue: 8192 })
const app = spawn(resolve('apps/windows/src-tauri/target/release/echoagent.exe'), [], {
  env: {
    ...process.env,
    WEBVIEW2_USER_DATA_FOLDER: profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=0 --mute-audio`,
  },
})
try {
  let port
  for await (const event of events) {
    if (!event.filename || basename(event.filename) !== 'DevToolsActivePort') continue
    const data = await readFile(join(dataFolder, event.filename), 'utf8')
    if (data.includes('/devtools/')) {
      port = Number(data.split('\n')[0])
      break
    }
  }
  assert.ok(port)
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 30000 })
  const context = browser.contexts()[0]
  const page = context.pages()[0] ?? (await context.waitForEvent('page'))
  page.on('pageerror', (e) => console.log(e.message.slice(0, 180)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().split('?')[0].slice(0, 180))
  })
  await page.waitForURL(/tauri\.localhost/)
  await page.locator('#paste').waitFor()
  await page.locator('footer summary').click()
  await page.fill('#keys', 'Ctrl+Shift+F11')
  await page.click('#register')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('enabled'))
  await page.click('#unregister')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('removed'))
  await page.click('#download')
  await page.waitForFunction(
    () => /installed|Could not/.test(document.querySelector('#status').textContent),
    null,
    { timeout: 150000 },
  )
  assert.match(await page.textContent('#status'), /installed/)
  await page.fill('#source', 'This private test uses the Windows desktop player.')
  await page.click('#play')
  await page.waitForFunction(
    () => /Playing|failed|Could not/.test(document.querySelector('#status').textContent),
    null,
    { timeout: 90000 },
  )
  assert.match(await page.textContent('#status'), /Playing/)
  await page.click('#stop')
  await page.click('#erase')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('cleared'))
  await writeFile(
    'reports/windows.json',
    JSON.stringify({ webview: browser.version(), shortcut: true, playing: true, cleared: true }),
  )
  await browser.close()
} finally {
  app.kill()
}
