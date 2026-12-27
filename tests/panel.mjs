import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const extension = resolve('dist/extension')
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--mute-audio'],
})
try {
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const page = context.pages()[0]
  const session = await context.newCDPSession(page)
  const targets = async () => (await session.send('Target.getTargets')).targetInfos
  const config = await sw.evaluate(async () => ({
    behavior: await chrome.sidePanel.getPanelBehavior(),
    options: await chrome.sidePanel.getOptions({}),
    permissions: await chrome.permissions.getAll(),
  }))
  assert.equal(config.behavior.openPanelOnActionClick, true)
  assert.deepEqual(config.permissions.origins, [])
  console.log(config)
  const panelUrl = sw.url().replace('background.js', 'index.html')
  const tab = await context.newPage()
  await tab.goto(panelUrl)
  await tab.fill('#source', 'The service worker may stop without losing this example.')
  const id = new URL(sw.url()).hostname
  const cdp = await context.newCDPSession(tab)
  function state(expected) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Missing worker state ' + expected)), 12000)
      const listener = ({ versions }) => {
        const found = versions.find((v) => v.scriptURL === sw.url() && v.runningStatus === expected)
        if (found) {
          clearTimeout(timer)
          cdp.off('ServiceWorker.workerVersionUpdated', listener)
          resolve(found)
        }
      }
      cdp.on('ServiceWorker.workerVersionUpdated', listener)
    })
  }
  const running = state('running')
  await cdp.send('ServiceWorker.enable')
  const { versionId } = await running
  const stopped = state('stopped')
  await cdp.send('ServiceWorker.stopWorker', { versionId })
  await stopped
  const fresh = state('running')
  await tab.evaluate(async () =>
    chrome.runtime.sendMessage({ type: 'selected', windowId: (await chrome.windows.getCurrent()).id }),
  )
  await fresh
  assert.match(await tab.inputValue('#source'), /^The service worker/)
  const result = { config, restarted: true, panelOpened: false }
  await writeFile('reports/panel.json', JSON.stringify(result, null, 2))
  const created = context
    .waitForEvent('page', { predicate: (p) => p.url() === panelUrl, timeout: 8000 })
    .catch(() => undefined)
  await tab.evaluate(async () => {
    const win = await chrome.windows.getCurrent()
    await chrome.sidePanel.open({ windowId: win.id })
  })
  const panel = await created
  const matches = (await targets()).filter((t) => t.url === `chrome-extension://${id}/index.html`)
  console.log(
    'extension targets',
    matches.map((t) => t.type),
  )
  assert.ok(panel || matches.length >= 2)
  result.panelOpened = true
  await writeFile('reports/panel.json', JSON.stringify(result, null, 2))
  await tab.evaluate(async () =>
    chrome.sidePanel.close({ windowId: (await chrome.windows.getCurrent()).id }),
  )
} finally {
  await context.close()
}
