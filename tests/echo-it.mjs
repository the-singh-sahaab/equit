import { chromium } from 'playwright'
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { piperFiles, piperBase } from '../packages/assets.ts'

// Only synthetic pages. Pre-grant the three optional hosts in a disposable copy
// because Chrome's permission dialog belongs to browser UI outside Playwright.
const dir = await mkdtemp(join(tmpdir(), 'opencode', 'echo-test-'))
await cp('dist/extension', dir, { recursive: true })
const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'))
manifest.host_permissions = manifest.optional_host_permissions
await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  args: ['--mute-audio', `--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
})
const hosts = ['chatgpt.com', 'claude.ai', 'gemini.google.com']
const templates = [
  '<article data-turn="assistant"><div data-message-author-role="assistant"><div class="markdown">TEXT</div></div><button data-testid="copy-turn-action-button">Copy</button></article>',
  '<div data-is-streaming="false"><div class="font-claude-response"><div class="standard-markdown">TEXT</div></div><button data-testid="action-bar-copy">Copy</button></div>',
  '<model-response><message-content><div class="markdown">TEXT</div></message-content><button data-test-id="copy-button">Copy</button></model-response>',
]
const report = []
try {
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const player = sw.url().replace('background.js', 'index.html')
  const setup = await context.newPage()
  await context.route(/^https?:/, async (route) => {
    const url = route.request().url()
    const name = piperFiles.find(([name]) => url === piperBase + name)?.[0]
    if (name)
      return route.fulfill({ path: 'models/' + name, headers: { 'Access-Control-Allow-Origin': '*' } })
    if (hosts.some((host) => url === `https://${host}/fixture`))
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><main><div data-message-author-role="user">Private prompt</div></main>',
      })
    return route.abort()
  })
  await setup.goto(player)
  await setup.click('#echoSites summary')
  console.log('Site controls:', await setup.locator('#siteOptions').innerText())
  for (const host of hosts) {
    const enabled = await setup.evaluate(
      (origin) => chrome.runtime.sendMessage({ type: 'configure', origin }),
      `https://${host}/*`,
    )
    assert.equal(enabled, true, host)
  }
  const page = await context.newPage()
  await setup.evaluate(() => {
    window.getPanel = () =>
      chrome.extension.getViews().find((w) => w !== window && w.location.href === location.href)
  })
  for (const [i, host] of hosts.entries()) {
    await page.goto(`https://${host}/fixture`)
    const add = async (text) =>
      page.evaluate(
        (html) => document.querySelector('main').insertAdjacentHTML('beforeend', html),
        templates[i].replace('TEXT', text),
      )
    await add('Previous answer.')
    const button = page.getByRole('button', { name: 'Echo it', exact: true })
    await button.waitFor({ timeout: 5000 })
    await page.evaluate(() => document.querySelector('main').setAttribute('aria-busy', 'true'))
    await button.waitFor({ state: 'detached', timeout: 3000 })
    const reply = `## **Answer ${i + 1}**`
    await add(
      `<h2>${reply}</h2><p>Here is a short test, with a pause.</p><button>Copy code</button><span hidden>Secret</span>`,
    )
    await page.evaluate(() => document.querySelector('main').removeAttribute('aria-busy'))
    await button.waitFor({ timeout: 5000 })
    assert.equal(await button.count(), 1)
    assert.equal(
      await button.evaluate(
        (b) => b.previousElementSibling === document.querySelector('main > :last-child > button'),
      ),
      true,
    )
    await button.evaluate((b) => b.click())
    if (i === 0) assert.equal(await setup.evaluate(() => !!window.getPanel()), false)
    assert.equal(await setup.inputValue('#source'), '')
    await button.click()
    await setup.waitForFunction(
      (text) => window.getPanel()?.document.querySelector('#source')?.value.includes(text),
      reply,
      { timeout: 7000 },
    )
    if (i === 0) {
      await setup.waitForFunction(
        () =>
          window.getPanel().document.querySelector('#download').textContent ===
          'Download voice & listen',
      )
      await setup.evaluate(() => window.getPanel().document.querySelector('#download').click())
    }
    assert.equal(
      await setup.evaluate(() => window.getPanel().document.querySelector('#source').value),
      `${reply}\n\nHere is a short test, with a pause.`,
    )
    assert.equal(await setup.inputValue('#source'), '')
    await setup.waitForFunction(
      () =>
        /Playing|failed|blocked|Could not/.test(
          window.getPanel().document.querySelector('#status').textContent,
        ),
      null,
      { timeout: 60000 },
    )
    assert.match(
      await setup.evaluate(() => window.getPanel().document.querySelector('#status').textContent),
      /Playing/,
    )
    assert.equal(
      await setup.evaluate(() => window.getPanel().document.querySelector('#spoken').textContent),
      `Answer ${i + 1}`,
    )
    await setup.evaluate(() => window.getPanel().document.querySelector('#stop').click())
    report.push({ host, synthetic: true, latestOnly: true, openedAndPlayed: true })
    console.log(report.at(-1))
  }
  const secondURL = `https://${hosts[0]}/fixture`
  const created = context.waitForEvent('page', { timeout: 10000 })
  const secondId = await setup.evaluate(
    async () => (await chrome.windows.create({ url: 'about:blank' })).id,
  )
  const second = await created
  await second.goto(secondURL)
  await second.locator('main').waitFor({ state: 'attached', timeout: 5000 })
  await second.evaluate(
    (html) => document.querySelector('main').insertAdjacentHTML('beforeend', html),
    templates[0].replace('TEXT', 'Only in window two.'),
  )
  await second.getByRole('button', { name: 'Echo it', exact: true }).click()
  await setup.evaluate(() => {
    window.sources = () =>
      chrome.extension
        .getViews()
        .filter((w) => w !== window && w.location.href === location.href)
        .map((w) => w.document.querySelector('#source')?.value)
        .sort()
  })
  await setup.waitForFunction(() => window.sources().includes('Only in window two.'), null, {
    timeout: 10000,
  })
  assert.deepEqual(await setup.evaluate(() => window.sources()), [
    '## **Answer 3**\n\nHere is a short test, with a pause.',
    'Only in window two.',
  ])
  await setup.evaluate((id) => chrome.windows.remove(id), secondId)
  console.log('Second window received its own answer; original panel unchanged.')
  await writeFile(
    'reports/echo-it.json',
    JSON.stringify({ sites: report, separateWindows: true }, null, 2),
  )
} finally {
  await context.close()
  await rm(dir, { recursive: true, force: true })
}
