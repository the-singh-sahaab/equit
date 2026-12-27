import { assets, cacheName, checksum, host, type Voice } from './assets.ts'
export async function load(voice: Voice, progress: (value: number) => void, signal?: AbortSignal) {
  const cache = await caches.open(cacheName)
  const list = assets(voice)
  const total = list.reduce((n, f) => n + f[1], 0)
  const loaded: ArrayBuffer[] = []
  let done = 0
  for (const [file, size, hash] of list) {
    const url = host(voice) + file
    const stored = await cache.match(url)
    if (!stored && !signal) throw Error('Consent needed')
    const response =
      stored ??
      (await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: AbortSignal.any([signal!, AbortSignal.timeout(240000)]),
      }))
    if (!response.ok || !response.body) throw Error('Download failed')
    const bytes = new Uint8Array(size)
    const reader = response.body.getReader()
    let offset = 0
    while (true) {
      const read = await reader.read()
      if (read.done) break
      if (read.value.length > size - offset) {
        await cache.delete(url)
        await reader.cancel()
        throw Error('Damaged file')
      }
      bytes.set(read.value, offset)
      offset += read.value.length
      progress((done + offset) / total)
    }
    if (offset !== size || (await checksum(bytes.buffer)) !== hash) {
      await cache.delete(url)
      throw Error('Damaged file')
    }
    signal?.throwIfAborted()
    if (!stored) await cache.put(url, new Response(bytes))
    loaded.push(bytes.buffer)
    done += size
  }
  return loaded
}
