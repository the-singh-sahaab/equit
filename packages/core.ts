import { conversational, prices, readingLine } from './natural.ts'
export type Mode = 'natural' | 'full' | 'smart' | 'skip'
export interface Chunk {
  id: string
  start: number
  end: number
  spoken: string
  chapter: number
  estimate: number
}
export interface Chapter {
  title: string
  first: number
  start: number
}
export interface DocumentIndex {
  readonly source: string
  chunks: Chunk[]
  chapters: Chapter[]
}
const symbols: Record<string, string> = {
  '#': 'hash',
  '=': 'equals',
  '+': 'plus',
  '*': 'star',
  '/': 'slash',
  '\\': 'backslash',
  '|': 'bar',
  _: 'underscore',
  '<': 'less than',
  '>': 'greater than',
  '`': 'backtick',
  '^': 'to the power of',
  '~': 'tilde',
  '@': 'at',
  '&': 'and',
  '%': 'percent',
  $: 'dollar',
  '[': 'open bracket',
  ']': 'close bracket',
  '{': 'open brace',
  '}': 'close brace',
  '(': 'open parenthesis',
  ')': 'close parenthesis',
  '-': 'dash',
  ':': 'colon',
  ';': 'semicolon',
  '.': 'dot',
  ',': 'comma',
  '!': 'exclamation',
  '?': 'question',
  '"': 'quote',
  "'": 'apostrophe',
}
function normalize(raw: string, mode: Mode, code: boolean): string {
  let text = (mode === 'natural' && !code ? prices(raw) : raw)
    .trim()
    .replace(/(\d)\.(\d+)/g, (_, n: string, digits: string) => `${n} point ${[...digits].join(' ')}`)
  if (mode === 'smart') {
    text = text
      .replace(/^#{1,6}\s+/, '')
      .replace(/\b[A-Z]{2,6}\b/g, (v) => [...v].join(' '))
      .replace(/\|/g, ', ')
  }
  if (mode === 'natural') {
    text = conversational(text, code)
    if (!/[\p{L}\p{N}]/u.test(text)) return ''
  }
  const literal = mode !== 'natural' && (code || !/\p{L}|\p{N}/u.test(text))
  return Array.from(text, (c) => {
    if (mode === 'natural' && /[\p{Cc}]/u.test(c)) return ' '
    if (symbols[c] && (literal || !`.,:;!?'\"-`.includes(c))) return ` ${symbols[c]} `
    if (/[\p{Extended_Pictographic}\p{Cc}\p{Sm}]/u.test(c) && !/\s/.test(c))
      return ` Unicode ${c.codePointAt(0)!.toString(16)} `
    return c
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
function* spans(line: string, code: boolean) {
  let pending = ''
  const sentences = code ? [{ segment: line }] : segmenter.segment(line)
  for (const { segment } of sentences) {
    pending += segment
    if (/\b(?:Mr|Dr|Mrs|Ms|Prof|e\.g|i\.e)\.\s*$/i.test(pending)) continue
    while (pending.length > 185) {
      const last = pending.slice(0, 185).lastIndexOf(' ')
      const next = pending.indexOf(' ', 185)
      const cut = last > 0 ? last + 1 : next < 0 ? pending.length : next + 1
      yield pending.slice(0, cut)
      pending = pending.slice(cut)
    }
    if (pending) yield pending
    pending = ''
  }
  if (pending) yield pending
}
export function parse(source: string, mode: Mode): DocumentIndex {
  if (!source.trim()) throw Error('Paste a response first.')
  const chunks: Chunk[] = [],
    chapters: Chapter[] = []
  let pos = 0,
    fence = '',
    leading = 0
  for (const line of source.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1]
    const code = !!(marker || fence)
    const reading = mode === 'natural' ? readingLine(line, code, !!marker) : line
    const heading =
      !code &&
      (mode === 'natural' && /^\s*#{1,6}\s/.test(line)
        ? reading.trim()
        : line.match(/^#{1,6}\s+(.+)/)?.[1]?.trim())
    if (marker && !fence) fence = marker
    else if (marker?.startsWith(fence)) fence = ''
    if (mode === 'skip' && code) {
      pos += line.length
      leading = pos
      continue
    }
    let first = true
    for (const span of spans(reading, code)) {
      pos += span.length
      const spoken = normalize(span, mode, code)
      if (!spoken) {
        if (chunks.length && chunks.at(-1)!.end === leading) {
          chunks.at(-1)!.end = pos
          leading = pos
        }
        continue
      }
      if (!chapters.length || (heading && first)) {
        chapters.push({ title: heading || 'Opening', first: chunks.length, start: leading })
      }
      first = false
      chunks.push({
        id: `v1:${leading}`,
        start: leading,
        end: pos,
        spoken,
        chapter: chapters.length - 1,
        estimate: Math.max(1, spoken.split(/\s+/).length / 2.7),
      })
      leading = pos
    }
  }
  if (!chunks.length) throw Error('No speech in this mode. Try Full narration.')
  return { source, chunks, chapters }
}
export function locate(lengths: number[], seconds: number): [number, number] {
  let index = 0
  while (index < lengths.length - 1 && seconds >= lengths[index]!) {
    seconds -= lengths[index++]!
  }
  return [index, Math.max(0, Math.min(seconds, lengths[index] ?? 0))]
}
export class AudioCache {
  entries = new Map<number, Blob>()
  bytes = 0
  readonly limit: number
  constructor(limit = 48 * 1024 * 1024) {
    this.limit = limit
  }
  get(i: number) {
    return this.entries.get(i)
  }
  put(i: number, blob: Blob, current: number) {
    if (blob.size > this.limit) throw Error('Chunk exceeds cache')
    this.bytes += blob.size - (this.get(i)?.size ?? 0)
    this.entries.set(i, blob)
    for (const [key, item] of this.entries) {
      if (this.bytes <= this.limit) break
      if (key === current || key === i) continue
      this.entries.delete(key)
      this.bytes -= item.size
    }
    if (this.bytes > this.limit) {
      this.entries.delete(i)
      this.bytes -= blob.size
      throw Error('Cache full')
    }
  }
  clear() {
    this.entries.clear()
    this.bytes = 0
  }
}
