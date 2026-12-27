import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, locate, AudioCache } from '../packages/core.ts'
import { Scheduler } from '../packages/scheduler.ts'
import { readBookmark } from '../packages/resume.ts'
import { wav, joinWav } from '../packages/wav.ts'

test('Natural reads the words, keeps punctuation for pauses and preserves the exact source', () => {
  const source = '## **Next steps**\r\n\n- **Here is** a *simple* idea, try it.\n---\n> You are ready!\n'
  const doc = parse(source, 'natural')
  assert.equal(doc.source, source)
  assert.equal(doc.chapters[0]?.title, 'Next steps')
  assert.deepEqual(
    doc.chunks.map((c) => c.spoken),
    ['Next steps', "Here's a simple idea, try it.", "You're ready!"],
  )
  assert.equal(doc.chunks.map((c) => source.slice(c.start, c.end)).join(''), source)
  assert.equal(
    parse('## **Next steps**', 'full').chunks[0]?.spoken,
    'hash hash star star Next steps star star',
  )
  assert.doesNotThrow(() =>
    readBookmark(
      JSON.stringify({ version: 1, source, mode: 'natural', voice: 'lessac', id: 'v1:0', offset: 0 }),
    ),
  )
})

test('Natural keeps meaningful symbols, list content, table cells and fenced code', () => {
  const text =
    'Read [the guide](https://example.org) for `C#`.\n* 2 * 3 = 6\n| Time | Plan |\n| --- | :---: |\n| 9 | Meet |\n```js\nsum(a, b)\n```\n'
  const doc = parse(text, 'natural')
  assert.equal(doc.chunks.map((c) => text.slice(c.start, c.end)).join(''), text)
  const spoken = doc.chunks.map((c) => c.spoken).join(' ')
  assert.match(spoken, /Read the guide for C sharp/)
  assert.match(spoken, /2 times 3 equals 6/)
  assert.equal(parse('2**3=8', 'natural').chunks[0]?.spoken, '2 to the power of 3 equals 8')
  assert.equal(parse('### **Intro** ###', 'natural').chunks[0]?.spoken, 'Intro')
  assert.deepEqual(
    parse('1. **Start here**', 'natural').chunks.map((c) => c.spoken),
    ['1, Start here'],
  )
  assert.match(spoken, /Time, Plan 9, Meet/)
  assert.match(spoken, /sum.*a.*b/)
  assert.doesNotMatch(spoken, /hash|star|bar|backtick|comma|example.org|Unicode/)
  assert.throws(() => parse('---\n***\n', 'natural'), /No speech/)
})

test('Natural reads common AI symbols, prices and math without spelling character codes', () => {
  const source =
    '## ✅ **Here is the plan**\n* * *\nStart → Finish\n5 × 3 ≤ 20\n6 ÷ 3 − 1 = 1\nPay $10.50 today.'
  const doc = parse(source, 'natural')
  assert.deepEqual(
    doc.chunks.map((c) => c.spoken),
    [
      "Here's the plan",
      'Start, Finish',
      '5 times 3 less than or equal to 20',
      '6 divided by 3 minus 1 equals 1',
      'Pay 10 dollars and 50 cents today.',
    ],
  )
  assert.equal(doc.chunks.map((c) => source.slice(c.start, c.end)).join(''), source)
})

test('T15 versioned resume rejects unsupported records and invalid offsets', () => {
  const record = { version: 1, source: 'Text.', voice: 'lessac', mode: 'full', id: 'v1:0', offset: 1.75 }
  assert.deepEqual(readBookmark(JSON.stringify(record)), record)
  for (const bad of [
    { version: 2 },
    { id: 'invalid' },
    { offset: -1 },
    { voice: 'network' },
    { mode: 'other' },
    { source: ' ' },
  ]) {
    assert.throws(() => readBookmark(JSON.stringify({ ...record, ...bad })))
  }
})
test('T17 bad samples rejected and exported header reflects all samples', async () => {
  assert.throws(() => wav(new Float32Array([NaN]), 24000))
  assert.throws(() => wav(new Float32Array([0, 0]), 24000))
  const part = wav(new Float32Array([0.25, -0.25]), 24000)
  const view = new DataView(await (await joinWav([part.blob, part.blob])).arrayBuffer())
  assert.equal(view.getUint32(40, true), 8)
  assert.equal(view.getUint32(24, true), 24000)
})
test('T04 buffered advance keeps the next synthesis and stops at lookahead bound', async () => {
  const requests: number[] = []
  const queue = new Scheduler(
    Array(20).fill(10),
    async (i) => {
      requests.push(i)
      if (i === 2) queue.want(1, 1)
      return { blob: new Blob(['ok']), seconds: 10 }
    },
    () => {},
    () => assert.fail(),
  )
  queue.want(0, 1)
  await new Promise(setImmediate)
  assert.deepEqual(requests, [0, 1, 2, 3])
  queue.stop()
})

const fixture =
  '# Start\r\nDr. Lee wrote 3.14.\n```py\nprint("🌊")\n```\n# Next\n| A | B |\nhttps://example.org\n'
test('T01 T02 immutable spans, heading anchors and golden phrases', () => {
  assert.throws(() => parse('   ', 'full'))
  const doc = parse(fixture, 'full')
  assert.equal(doc.source, fixture)
  assert.deepEqual(
    doc.chapters.map((c) => c.title),
    ['Start', 'Next'],
  )
  assert.deepEqual(
    doc.chunks.slice(0, 2).map((c) => [c.start, c.end, c.spoken]),
    [
      [0, 9, 'hash Start'],
      [9, 29, 'Dr. Lee wrote 3 point 1 4.'],
    ],
  )
  assert.deepEqual(doc.chunks, parse(fixture, 'full').chunks)
  assert.match(doc.chunks.map((c) => c.spoken).join(' '), /print/)
  assert.doesNotMatch(
    parse(fixture, 'skip')
      .chunks.map((c) => c.spoken)
      .join(' '),
    /print/,
  )
  assert.match(parse('API = 5', 'smart').chunks[0].spoken, /A P I equals 5/)
})
test('T02 T03 full coverage, Unicode, Markdown, code, long and hostile input', () => {
  for (const source of [
    fixture,
    '👩‍🔬'.repeat(300),
    '  \n\n <img onerror=alert()> DUMMY_SECRET',
    'x'.repeat(900),
    'public static void main() {}\n$ echo "Grüße"\nERROR: x^2 + β = 7\n[title](https://example.org)',
    ...[100, 2000, 5000, 10000].map((n) => 'Research requires repeatable trials. '.repeat(n / 4)),
  ]) {
    const doc = parse(source, 'full')
    assert.equal(doc.chunks.map((c) => source.slice(c.start, c.end)).join(''), source)
    for (const c of doc.chunks) {
      assert.ok(source.slice(c.start, c.end).isWellFormed())
      assert.ok(c.spoken.trim())
    }
  }
})
test('T05 T15 mixed timeline and bounded cache protects current', () => {
  assert.deepEqual(locate([2, 4, 10], 3.5), [1, 1.5])
  const cache = new AudioCache(6)
  for (const key of [0, 1, 2]) cache.put(key, new Blob(['abc']), 0)
  assert.ok(cache.get(0))
  assert.equal(cache.get(1), undefined)
  assert.equal(cache.bytes, 6)
  cache.clear()
  assert.equal(cache.bytes, 0)
})
test('T03 T06 T07 T08 one in flight, seek supersedes pending, stop discards late audio', async () => {
  const requests: number[] = []
  const finishes: Array<() => void> = []
  const ready: number[] = []
  const queue = new Scheduler(
    Array(1000).fill(10),
    (i) =>
      new Promise((resolve) => {
        requests.push(i)
        finishes.push(() => resolve({ blob: new Blob(['test']), seconds: 9 }))
      }),
    (i) => ready.push(i),
    () => assert.fail(),
  )
  queue.want(0, 1)
  assert.deepEqual(requests, [0])
  queue.want(4, 1)
  queue.want(500, 2)
  finishes.shift()!()
  await new Promise(setImmediate)
  assert.deepEqual(requests, [0, 500])
  assert.deepEqual(ready, [])
  finishes.shift()!()
  await new Promise(setImmediate)
  assert.deepEqual(ready, [500])
  queue.want(500, 3)
  assert.deepEqual(requests, [0, 500, 501])
  queue.stop()
  finishes.shift()!()
  await new Promise(setImmediate)
  assert.deepEqual(ready, [500])
  assert.equal(queue.cache.bytes, 0)
})
