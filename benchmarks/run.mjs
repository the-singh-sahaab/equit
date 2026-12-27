import { chromium } from 'playwright'
import { cpus, totalmem, freemem, release } from 'node:os'
import { writeFile, appendFile } from 'node:fs/promises'
import { bundle } from '../bundle.mjs'
import { serve } from '../server.mjs'
import cases from './inputs.json' with { type: 'json' }
const threads = Number(process.env.THREADS ?? 1)
if (![1, 2, 4, 8].includes(threads)) throw Error('Unsupported thread count')
const optimization = process.env.GRAPH ?? 'all'
if (!['all', 'basic', 'disabled'].includes(optimization)) throw Error('Unsupported GRAPH option')
const dir = `dist/bench-${threads}-${optimization}`
await bundle(['benchmarks/browser.ts'], dir)
await writeFile(dir + '/index.html', '<script type=module src=browser.js></script>')
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] })
const { server, url } = await serve(dir, 0, true, threads > 1)
const runs = Number(process.argv[2] ?? 10)
const engines = process.argv.slice(3)
const stamp = Date.now()
const log = `benchmarks/run-${stamp}.jsonl`
const metadata = {
  stamp,
  browser: browser.version(),
  os: release(),
  processor: cpus()[0].model,
  total: totalmem(),
  free: freemem(),
  threads,
  optimization,
  gpu: false,
  runs,
}
console.log(log, metadata)
await writeFile(log, JSON.stringify(metadata) + '\n')
try {
  for (const engine of engines.length ? engines : ['quantized', 'piper', 'fp16']) {
    const page = await browser.newPage()
    await page.addInitScript(
      ([n, opt]) => {
        window.benchmarkThreads = n
        window.optimization = opt
      },
      [threads, optimization],
    )
    page.on('pageerror', (e) => console.error(e.message.slice(0, 200)))
    try {
      await page.goto(url)
      await page.waitForFunction(() => window.measure !== undefined, null, { timeout: 10000 })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Performance.enable')
      for (const [name, text] of Object.entries(cases)) {
        if (process.env.CASE && name !== process.env.CASE) continue
        for (const phase of ['cold', 'warm']) {
          for (let iteration = 0; iteration < runs; iteration++) {
            const result = await page.evaluate(
              (args) => window.measure(args),
              [engine, text, phase === 'cold'],
            )
            const metrics = (await cdp.send('Performance.getMetrics')).metrics
            const heap = metrics.find((x) => x.name === 'JSHeapUsedSize')?.value
            await appendFile(
              log,
              JSON.stringify({
                engine,
                case: name,
                phase,
                iteration,
                ...result,
                heap,
                free: freemem(),
              }) + '\n',
            )
            if (!iteration) console.log(engine, name, phase, result)
          }
        }
      }
    } catch (error) {
      const message = error.message.slice(0, 400)
      console.error(engine, message)
      await appendFile(log, JSON.stringify({ engine, error: message }) + '\n')
      process.exitCode = 1
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
  server.close()
}
