import type { Voice } from './assets.ts'
import type { Mode } from './core.ts'

export type Bookmark = {
  version: 1
  source: string
  id: string
  offset: number
  mode: Mode
  voice: Voice
}

export function readBookmark(raw: string | null): Bookmark {
  const record: unknown = JSON.parse(raw ?? 'null')
  if (!record || typeof record !== 'object') throw Error('Missing bookmark')
  const data = record as Partial<Bookmark>
  if (
    data.version !== 1 ||
    typeof data.source !== 'string' ||
    !data.source.trim() ||
    data.source.length > 500000 ||
    typeof data.id !== 'string' ||
    !/^v1:\d+$/.test(data.id) ||
    typeof data.offset !== 'number' ||
    !Number.isFinite(data.offset) ||
    data.offset < 0 ||
    !['natural', 'smart', 'skip', 'full'].includes(data.mode ?? '') ||
    !['af_bella', 'af_heart', 'lessac'].includes(data.voice ?? '')
  ) {
    throw Error('Unsupported bookmark')
  }
  return data as Bookmark
}
