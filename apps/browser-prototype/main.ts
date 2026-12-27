import { parse, locate, type DocumentIndex, type Mode } from '../../packages/core.ts'
import { assets, host, cacheName, type Voice } from '../../packages/assets.ts'
import { LocalEngine } from '../../packages/engine.ts'
import { Scheduler } from '../../packages/scheduler.ts'
import { joinWav } from '../../packages/wav.ts'
import { load } from '../../packages/load.ts'
import { readBookmark, type Bookmark } from '../../packages/resume.ts'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => el<HTMLInputElement>(id)
const button = (id: string) => el<HTMLButtonElement>(id)
const click = (id: string, action: () => void) => {
  button(id).onclick = action
}
const say = (text: string) => {
  el('status').textContent = text
}
const source = el<HTMLTextAreaElement>('source'),
  audio = el<HTMLAudioElement>('audio')
const voice = el<HTMLSelectElement>('voice'),
  mode = el<HTMLSelectElement>('mode')
const rate = el<HTMLSelectElement>('rate'),
  volume = input('volume'),
  seek = input('seek')
const remember = input('remember'),
  engine = new LocalEngine()
const format = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const sum = (values: number[]) => values.reduce((n, x) => n + x, 0)
const selected = () => voice.value as Voice
let doc: DocumentIndex | undefined,
  queue: Scheduler | undefined,
  raw = ''
let index = 0,
  offset = 0,
  epoch = 0,
  url = '',
  desired = false,
  loading = false,
  installed = false,
  ended = false,
  drag = false
let fileCheck = 0
let pending = new AbortController()
let timeline: number[] = []
let lastSave = 0
let latestRtf = 0
let playAfterDownload = false
const position = () => offset || (url ? audio.currentTime : 0)
const speed = () => Number(rate.value)
// Only installed assets are opened. An idle warm worker never sees a document.
let warm: { voice: Voice; ready: Promise<boolean>; timer: number } | undefined
function releaseVoice() {
  if (warm) clearTimeout(warm.timer)
  warm = undefined
  engine.dispose()
}
function prepareVoice() {
  if (warm || loading || queue || !installed) return
  const v = selected()
  const ready = engine
    .initialize(v, () => {})
    .then(
      () => true,
      () => {
        if (warm?.ready === ready) {
          releaseVoice()
          void checkFiles()
          say('Could not prepare the voice. Check voice files and retry.')
        }
        return false
      },
    )
  warm = { voice: v, ready, timer: window.setTimeout(releaseVoice, 90000) }
}
function preferences() {
  try {
    localStorage.setItem(
      'echo.prefs',
      JSON.stringify({ voice: voice.value, rate: rate.value, volume: volume.value }),
    )
  } catch {
    say('Preferences could not be saved.')
  }
}
function save() {
  if (!remember.checked || !doc) return
  try {
    localStorage.setItem(
      'echo.resume',
      JSON.stringify({
        version: 1,
        source: doc.source,
        id: doc.chunks[index]!.id,
        offset: position(),
        mode: mode.value as Mode,
        voice: selected(),
      } satisfies Bookmark),
    )
    button('restore').disabled = false
  } catch {
    say('Storage is full. Your place was not saved.')
  }
}
function privacy() {
  el('privacy').textContent = remember.checked ? 'Saving on device' : 'Private session'
  try {
    if (!remember.checked) localStorage.removeItem('echo.resume')
    button('restore').disabled = !localStorage.getItem('echo.resume')
  } catch {
    remember.checked = false
    button('restore').disabled = true
    el('privacy').textContent = 'Private session'
    say('Saved text unavailable. Check your browser storage settings.')
  }
}
function update() {
  el('slow').hidden = latestRtf * speed() < 1
  button('play').textContent = desired ? 'Pause' : ended ? 'Replay' : queue ? 'Resume' : 'Listen'
  button('play').disabled = loading || !installed
  button('download').disabled = loading
  button('download').textContent = playAfterDownload ? 'Download voice & listen' : 'Download voice'
  el('loading').hidden = !loading
  el('setup').hidden = installed || loading
  el('local').textContent = loading ? 'Preparing…' : installed ? 'Available offline' : 'Voice needed'
  const partial = queue && queue.measured.size !== timeline.length
  const now = sum(timeline.slice(0, index)) + position(),
    total = sum(timeline)
  seek.disabled = !doc
  if (!drag) {
    seek.max = String(total || 1)
    seek.value = String(now)
  }
  el('elapsed').textContent = format(drag ? Number(seek.value) : now)
  el('total').textContent =
    `${partial || (doc && !queue) ? '≈ ' : ''}${format(total)} · ${format(Math.max(0, total - now) / speed())} left`
  let ahead = 0
  for (let i = index; queue?.cache.get(i); i++) ahead += timeline[i]!
  el('ahead').textContent = format(Math.max(0, ahead - position())) + ' buffered'
  button('export').disabled = !queue || queue.cache.entries.size !== timeline.length
  for (const id of ['prev', 'next', 'back', 'forward', 'prevCh', 'nextCh']) button(id).disabled = !doc
}
function draw() {
  const canvas = el<HTMLCanvasElement>('buffer'),
    ctx = canvas.getContext('2d')!
  canvas.width = canvas.clientWidth || 300
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent')
  const scale = canvas.width / (sum(timeline) || 1)
  let left = 0
  timeline.forEach((s, i) => {
    if (queue?.cache.get(i)) ctx.fillRect(left, 0, s * scale, 5)
    left += s * scale
  })
}
function highlight() {
  if (!doc) return
  const chunk = doc.chunks[index]!,
    chapter = doc.chapters[chunk.chapter]!
  el('title').textContent = (chapter.title === 'Opening' ? doc.chunks[0]!.spoken : chapter.title).slice(
    0,
    100,
  )
  const mark = document.createElement('mark')
  mark.textContent = doc.source.slice(chunk.start, chunk.end)
  el('passage').replaceChildren(mark)
  el('spoken').textContent = chunk.spoken
}
function detach() {
  audio.onended = audio.onplaying = audio.onloadedmetadata = audio.onerror = null
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  if (url) URL.revokeObjectURL(url)
  url = ''
}
function stop(keepWarm = false) {
  epoch++
  playAfterDownload = false
  latestRtf = 0
  desired = loading = ended = drag = false
  queue?.stop()
  queue = undefined
  pending.abort()
  if (!keepWarm || !warm) releaseVoice()
  detach()
  index = offset = 0
  el('slow').hidden = true
  say('Stopped.')
  highlight()
  draw()
  update()
}
function setSource(value: string) {
  stop(true)
  doc = undefined
  timeline = []
  raw = value
  source.value = value
  el('count').textContent = `${value.match(/\S+/g)?.length ?? 0} words`
  el('original').textContent = value
  el('chapters').textContent = 'Headings appear here when you listen.'
  el('title').textContent = 'Ready when you are'
  el('passage').textContent = 'Your text and audio stay on this device.'
  el('spoken').textContent = ''
  say(value.trim() ? 'Press Listen when ready.' : 'Paste a response first.')
  update()
}
function prepare(anchor = 0) {
  try {
    const parsed = parse(raw, mode.value as Mode)
    doc = parsed
    timeline = parsed.chunks.map((c) => c.estimate)
    index = Math.max(
      0,
      parsed.chunks.findIndex((c) => c.end > anchor),
    )
    el('chapters').replaceChildren(
      ...parsed.chapters.map((c) => {
        const b = document.createElement('button')
        b.textContent = c.title
        b.onclick = () => jump(c.first, 0)
        return b
      }),
    )
    highlight()
    update()
    return true
  } catch (e) {
    say(e instanceof Error ? e.message : 'Check text.')
    return false
  }
}
async function checkFiles(prewarm = false) {
  const token = ++fileCheck,
    v = selected(),
    list = assets(v)
  installed = false
  el('downloadInfo').textContent =
    `Download ${(sum(list.map((f) => f[1])) / 1e6).toFixed(1)} MB from Hugging Face once for offline speech. Only voice files are requested.`
  update()
  try {
    const cache = await caches.open(cacheName)
    const ready = (await Promise.all(list.map(([name]) => cache.match(host(v) + name)))).every(Boolean)
    if (token === fileCheck && v === selected()) {
      installed = ready
      update()
      if (prewarm) prepareVoice()
    }
  } catch {
    say('Local storage is unavailable. Use Chrome with storage enabled.')
  }
}
function fail(message: string) {
  const at = index,
    when = position()
  stop()
  index = at
  offset = when
  highlight()
  say(message)
  update()
}
function play() {
  if (!desired || !url) return
  const current = url
  audio.playbackRate = speed()
  audio.preservesPitch = true
  void audio.play().catch(() => {
    if (url === current && desired) {
      desired = false
      say('Playback was blocked. Press Resume.')
      update()
    }
  })
}
function attach() {
  const blob = queue?.cache.get(index)
  if (!blob || url) return
  const here = (url = URL.createObjectURL(blob))
  audio.onloadedmetadata = () => {
    if (url !== here) return
    audio.currentTime = Math.max(0, Math.min(offset, audio.duration - 0.02))
    offset = 0
    play()
  }
  audio.onplaying = () => {
    if (url === here && desired) say('Playing on this device.')
  }
  audio.onerror = () => {
    if (url === here) fail('Audio could not play. Press Listen to retry.')
  }
  audio.onended = () => {
    if (url !== here || !desired) return
    if (index + 1 < timeline.length) jump(index + 1, 0)
    else {
      desired = false
      ended = true
      say('End of response.')
      update()
      save()
    }
  }
  audio.src = here
  audio.load()
}
function jump(i: number, seconds: number) {
  if (!doc) return
  detach()
  ended = false
  index = Math.max(0, Math.min(i, timeline.length - 1))
  offset = seconds
  highlight()
  say(
    queue && !queue.cache.get(index)
      ? 'Buffering this passage…'
      : desired
        ? 'Preparing playback…'
        : 'Paused.',
  )
  queue?.want(index, speed())
  attach()
  update()
  save()
}
async function start(consent: boolean) {
  if (!consent && !doc && !prepare()) return
  const token = ++epoch
  pending = new AbortController()
  loading = true
  desired = !consent
  el<HTMLProgressElement>('progress').value = 0
  say(consent ? 'Downloading and verifying voice files…' : 'Loading the local voice…')
  update()
  try {
    const progress = (p: number) => {
      el<HTMLProgressElement>('progress').value = p
    }
    if (consent) await load(selected(), progress, pending.signal)
    else if (warm && warm.voice === selected()) {
      const current = warm
      clearTimeout(current.timer)
      warm = undefined
      if (!(await current.ready)) throw Error('Voice load failed')
    } else await engine.initialize(selected(), progress)
    if (token !== epoch) return
    loading = false
    installed = true
    if (consent) {
      if (playAfterDownload) {
        playAfterDownload = false
        update()
        await start(false)
        return
      }
      say('Voice installed. Press Listen to begin.')
      update()
      prepareVoice()
      return
    }
    const parsed = doc!,
      signal = pending.signal
    queue = new Scheduler(
      timeline,
      (i) => engine.synthesize(parsed.chunks[i]!.spoken, signal),
      (i, rtf) => {
        if (token !== epoch) return
        latestRtf = rtf
        if (i === index) attach()
        if (i === index && !desired) say('Paused. This passage is ready.')
        draw()
        update()
      },
      () => {
        if (token === epoch) fail('Speech failed. Try Listen again or choose another voice.')
      },
    )
    jump(index, offset)
  } catch {
    if (token !== epoch) return
    fail('Could not load voice. Check storage, connection or available memory and retry.')
    await checkFiles()
  }
}
function change() {
  const anchor = doc?.chunks[index]?.start,
    wasPlaying = desired
  stop()
  doc = undefined
  timeline = []
  const token = epoch
  if (anchor !== undefined) prepare(anchor)
  preferences()
  void checkFiles(true).then(() => {
    if (token === epoch && installed && wasPlaying && doc && !queue && !loading) void start(false)
  })
}
function seekBy(delta: number) {
  jump(...locate(timeline, sum(timeline.slice(0, index)) + position() + delta))
}
click('play', () => {
  if (desired) {
    desired = false
    audio.pause()
    say('Paused.')
    save()
    update()
    return
  }
  if (!queue) {
    void start(false)
    return
  }
  desired = true
  if (ended) jump(0, 0)
  else if (url) play()
  else jump(index, offset)
  update()
})
click('download', () => void start(true))
click('cancel', () => {
  const downloading = !installed
  stop()
  say(downloading ? 'Cancelled. Press Download voice to retry.' : 'Cancelled. Press Listen to retry.')
  void checkFiles()
})
click('stop', () => {
  stop()
  void checkFiles()
})
click('back', () => seekBy(-10))
click('forward', () => seekBy(10))
click('prev', () => jump(index - 1, 0))
click('next', () => jump(index + 1, 0))
for (const [id, d] of [
  ['prevCh', -1],
  ['nextCh', 1],
] as const)
  click(id, () => {
    if (doc) jump(doc.chapters[doc.chunks[index]!.chapter + d]?.first ?? index, 0)
  })
seek.oninput = () => {
  drag = true
  update()
}
seek.onchange = () => {
  drag = false
  jump(...locate(timeline, Number(seek.value)))
}
voice.onchange = mode.onchange = change
rate.onchange = () => {
  audio.playbackRate = speed()
  queue?.want(index, speed())
  preferences()
  update()
}
volume.oninput = () => {
  audio.volume = Number(volume.value)
  preferences()
}
audio.ontimeupdate = () => {
  update()
  if (Date.now() - lastSave > 3000) {
    save()
    lastSave = Date.now()
  }
}
source.oninput = () => {
  setSource(source.value)
  if (!installed) void checkFiles()
}
source.onpaste = (e) => {
  const data = e.clipboardData?.getData('text/plain')
  if (data && source.selectionStart === 0 && source.selectionEnd === source.value.length) {
    e.preventDefault()
    if (data.length > 500000) {
      say('Paste up to 500,000 characters at once.')
      return
    }
    setSource(data)
    if (!installed) void checkFiles()
  }
}
click('example', () =>
  setSource(
    '# A quiet morning\nThe first train arrives just before sunrise. The station slowly fills with voices.\n\n# On the road\nBeyond the city, fields stretch all the way to the hills.',
  ),
)
click('clear', () => setSource(''))
remember.onchange = () => {
  privacy()
  save()
}
click('restore', () => {
  try {
    const saved = readBookmark(localStorage.getItem('echo.resume'))
    if (warm && warm.voice !== saved.voice) releaseVoice()
    setSource(saved.source)
    voice.value = saved.voice
    mode.value = saved.mode
    if (prepare()) {
      index = Math.max(
        0,
        doc!.chunks.findIndex((c) => c.id === saved.id),
      )
      offset = saved.offset
      highlight()
    }
    void checkFiles(true)
  } catch {
    say('Saved text unavailable. Paste a new response.')
  }
})
const privacyEvents = new BroadcastChannel('echoagent-privacy-v1')
function resetPlayer() {
  fileCheck++
  releaseVoice()
  remember.checked = false
  voice.selectedIndex = mode.selectedIndex = 0
  rate.value = volume.value = '1'
  audio.volume = 1
  installed = false
  setSource('')
  button('restore').disabled = true
  el('privacy').textContent = 'Private session'
}
privacyEvents.onmessage = ({ data }) => {
  if (data === 'erase') {
    resetPlayer()
    void checkFiles()
  }
}
window.addEventListener('storage', (event) => {
  if (event.key === 'echo.resume' && event.newValue === null) {
    remember.checked = false
    privacy()
  }
})
async function erasePreferences() {
  localStorage.removeItem('echo.prefs')
  localStorage.removeItem('echo.resume')
}
async function eraseShortcut() {
  if (!tauri) return
  input('keys').value = ''
  await tauri.invoke('shortcut', { keys: '' })
}
async function eraseModels() {
  await caches.delete(cacheName)
}
click('erase', async () => {
  resetPlayer()
  const [prefs, models, shortcut] = await Promise.allSettled([
    erasePreferences(),
    eraseModels(),
    eraseShortcut(),
  ])
  privacyEvents.postMessage('erase')
  await checkFiles()
  if (shortcut.status === 'rejected')
    say('Shortcut removal failed. Close the app and retry clearing data.')
  else if (prefs.status === 'rejected' || models.status === 'rejected')
    say('Unable to clear all storage. Clear browser site data.')
  else say('Local data cleared.')
})
click('export', async () => {
  if (!queue) return
  const token = epoch
  const output = await joinWav(timeline.map((_, i) => queue!.cache.get(i)!))
  if (token !== epoch) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(output)
  a.download = 'EchoAgent.wav'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})
window.addEventListener('pagehide', () => {
  save()
  stop()
})
window.addEventListener('resize', draw)
try {
  const prefs = JSON.parse(localStorage.getItem('echo.prefs') ?? 'null')
  if (
    prefs &&
    engine.listVoices().includes(prefs.voice) &&
    Array.from(rate.options).some((o) => o.value === prefs.rate) &&
    Number(prefs.volume) >= 0 &&
    Number(prefs.volume) <= 1
  ) {
    voice.value = prefs.voice
    rate.value = prefs.rate
    volume.value = prefs.volume
    audio.volume = Number(volume.value)
  }
  remember.checked = !!localStorage.getItem('echo.resume')
  privacy()
} catch {
  say('Preferences unavailable. Using defaults.')
}
void checkFiles(true)
async function echoText(text: string) {
  if (!text.trim() || text.length > 500000) {
    say('Choose between 1 and 500,000 characters to read.')
    return
  }
  setSource(text)
  const token = epoch
  await checkFiles(true)
  if (token !== epoch || loading || queue) return
  if (installed) await start(false)
  else {
    playAfterDownload = true
    update()
    say('Reply ready. Download a voice to start listening.')
    button('download').scrollIntoView({ block: 'nearest' })
  }
}
const runtime = (
  globalThis as typeof globalThis & {
    chrome?: {
      runtime?: {
        sendMessage: (msg: object) => Promise<string>
        onMessage: { addListener: (cb: (m: string) => void) => void }
      }
    }
  }
).chrome?.runtime
if (runtime && location.protocol === 'chrome-extension:') {
  const receive = async () => {
    try {
      const { chrome } = globalThis as typeof globalThis & {
        chrome: { windows: { getCurrent: () => Promise<{ id: number }> } }
      }
      const { id: windowId } = await chrome.windows.getCurrent()
      const value = await runtime.sendMessage({ type: 'selected', windowId })
      if (value) await echoText(value)
    } catch {
      say('Could not receive the reply. Try Echo it again.')
    }
  }
  runtime.onMessage.addListener((m) => {
    if (m === 'import') void receive()
  })
  void receive()
}
const tauri = (
  window as Window & {
    __TAURI_INTERNALS__?: { invoke: (cmd: string, args?: object) => Promise<string> }
  }
).__TAURI_INTERNALS__
if (location.protocol !== 'chrome-extension:' && (tauri || navigator.clipboard?.readText)) {
  button('clipboardListen').hidden = false
  click('clipboardListen', async () => {
    try {
      const text = tauri ? await tauri.invoke('clipboard') : await navigator.clipboard.readText()
      await echoText(text)
    } catch {
      say('Clipboard unavailable. Paste your response into the text box.')
    }
  })
}
if (tauri) {
  el('paste').hidden = el('hotkey').hidden = false
  click('paste', async () => {
    try {
      setSource(await tauri.invoke('clipboard'))
      void checkFiles()
    } catch {
      say('No supported clipboard text.')
    }
  })
  for (const id of ['register', 'unregister'])
    click(id, async () => {
      try {
        say(await tauri.invoke('shortcut', { keys: id === 'register' ? input('keys').value : '' }))
      } catch {
        say('Shortcut unavailable. Try another combination.')
      }
    })
}
