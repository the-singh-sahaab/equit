import { chromium } from 'playwright'
import { appendFile } from 'node:fs/promises'
import cases from './inputs.json' with { type: 'json' }
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const page = await browser.newPage({ offline: true })
  const voice = await page.evaluate(async () => {
    if (!speechSynthesis.getVoices().length)
      await new Promise((resolve) => {
        speechSynthesis.onvoiceschanged = resolve
        setTimeout(resolve, 3000)
      })
    return speechSynthesis.getVoices().find((v) => v.localService && v.name.includes('David'))?.name
  })
  if (!voice) throw Error('Local David not available offline')
  const file = `benchmarks/web-native-${Date.now()}.jsonl`
  for (const [name, text] of Object.entries(cases)) {
    for (let i = 0; i < 20; i++) {
      const result = await page.evaluate(
        ([voice, text]) =>
          new Promise((resolve, reject) => {
            const request = new SpeechSynthesisUtterance(text)
            const local = speechSynthesis.getVoices().find((v) => v.localService && v.name === voice)
            if (!local) return reject(Error('Local voice lost'))
            request.voice = local
            let started
            request.onstart = () => {
              started = performance.now()
            }
            request.onend = () =>
              resolve({ startMs: started - t, durationMs: performance.now() - started })
            request.onerror = (e) => reject(Error(e.error))
            const t = performance.now()
            speechSynthesis.speak(request)
            setTimeout(() => reject(Error('Timeout')), 60000)
          }),
        [voice, text],
      )
      await appendFile(
        file,
        JSON.stringify({ browser: browser.version(), voice, case: name, i, ...result }) + '\n',
      )
    }
    console.log(name, file)
  }
} finally {
  await browser.close()
}
