import { readFile, readdir, writeFile } from 'node:fs/promises'
const text = (path) => readFile(`benchmarks/${path}`, 'utf8')
const quantile = (arr, q) => Number(arr.sort((a, b) => a - b)[Math.ceil(arr.length * q) - 1].toFixed(4))
const stats = (arr, key) => [0.5, 0.95].map((q) => quantile(arr.map(key), q)).join(' / ')
const report = [
  '# CPU speech measurements',
  'Snapshot of recorded rows. Each pair is median / 95th percentile, nearest rank. At ten trials the 95th percentile is the maximum. Incomplete groups are provisional. Browser trials overlapped other work, including other models and builds; compare directionally. These are preparation times, not audible startup. See TESTING-RESULTS.md for limits.',
  '',
  '## Speech generation',
  'Cold: new inference session in a reused browser page with local bytes served over loopback, or new system speech object. Warm: same instance. Ready includes load plus synthesis. RTF = synthesis seconds per audio second.',
  '',
  '| File / engine | Input | State | n | Load ms | Generate ms | Ready ms | Audio s | RTF |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|',
]
for (const file of [
  'native.json',
  ...(await readdir('benchmarks')).filter((f) => /^run-.*jsonl$/.test(f)),
]) {
  const raw = await text(file)
  const config = file.endsWith('.json') ? null : JSON.parse(raw.split('\n')[0])
  const label = config ? `${file} (${config.threads}T, ${config.optimization ?? 'all'})` : file
  const rows = file.endsWith('.json')
    ? JSON.parse(raw)
    : raw
        .trim()
        .split('\n')
        .map((s) => JSON.parse(s))
        .slice(1)
  for (const [key, items] of Object.entries(
    Object.groupBy(
      rows.filter((r) => r.phase),
      (r) => `${r.engine} | ${r.case} | ${r.phase}`,
    ),
  )) {
    const values = [(r) => r.loadMs, (r) => r.ms, (r) => r.loadMs + r.ms, (r) => r.seconds, (r) => r.rtf]
    report.push(
      `| ${label} / ${key} | ${items.length} | ${values.map((fn) => stats(items, fn)).join(' | ')} |`,
    )
  }
  for (const r of rows.filter((r) => r.error)) report.push(`\n${file} ${r.engine} failed.\n`)
}
report.push(
  '',
  '## Chrome native speech, local David, network disabled',
  'Browser start event; no access to raw samples or synthesis wall time. One sequence of 20 utterances per case, no engine reload.',
  '',
)
for (const file of (await readdir('benchmarks')).filter((f) => /^web-native-.*jsonl$/.test(f))) {
  const rows = (await text(file))
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  for (const [name, items] of Object.entries(Object.groupBy(rows, (r) => r.case)))
    report.push(`- ${name} (${items.length}): ${stats(items, (r) => r.startMs)} ms`)
}
report.push(
  '',
  '## Browser seeks',
  'Times from slider change to browser playing event in milliseconds. One initial start per run.',
  '',
)
for (const file of (await readdir('benchmarks')).filter((f) => /^seek-.*jsonl$/.test(f))) {
  const [meta, ...rows] = (await text(file))
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  for (const cached of [true, false]) {
    const subset = rows.filter((r) => r.cached === cached)
    if (subset.length)
      report.push(
        `- ${file}, Chrome ${meta.browser}, ${cached ? 'cached' : 'uncached'} (${subset.length}): ${stats(subset, (r) => r.ms)} ms`,
      )
  }
}
report.push(
  '',
  '## Extension startup',
  'Click to first detected audio signal above 0.001 amplitude, measured with Web Audio before muted output. Cold clicks follow a reload; warm clicks wait for the worker. Asset install excluded.',
  '',
)
for (const file of (await readdir('benchmarks')).filter((f) => /^startup-.*jsonl$/.test(f))) {
  const rows = (await text(file))
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  for (const phase of ['cold', 'warm']) {
    const subset = rows.filter((r) => r.phase === phase)
    if (subset.length) {
      report.push(
        `- ${file}, Chrome ${rows[0].browser}, ${phase} (${subset.length}): ${stats(subset, (r) => r.firstSignalMs)} ms`,
      )
      if (subset.every((r) => Number.isFinite(r.modelSetupMs))) {
        report.push(
          `  - Worker startup and cached file reads: ${stats(subset, (r) => r.workerAndReadMs)} ms. Model setup: ${stats(subset, (r) => r.modelSetupMs)} ms.`,
          `  - First passage generation: ${stats(subset, (r) => r.firstPassageMs)} ms. Returned audio to detected signal: ${stats(subset, (r) => r.outputMs)} ms.`,
        )
      }
    }
  }
}
report.push(
  '',
  'Worker and read time runs from the initialization request to the last byte progress event. Model setup includes verifying the small configuration file and initializing the runtime and model. These stages can start before the click. Each percentile is computed separately; do not sum them.',
)
report.push(
  '',
  '## Sustained playback at selected 2× speed',
  'Only complete 30-minute trials are summarized. A gap counts when the interval from ended to playing exceeds 250 ms. Completed audio excludes the last partial passage.',
  '',
)
for (const file of (await readdir('benchmarks')).filter((f) => /^soak-.*jsonl$/.test(f))) {
  const rows = (await text(file))
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  const last = rows.at(-1)
  if (last.minute !== 30) continue
  const rate =
    last.wrongRate === undefined ? 'Rate check unavailable' : `Unexpected play rates: ${last.wrongRate}`
  report.push(
    `- ${file}: ${last.plays} starts, ${last.gaps} gaps (${(last.gapMs / 1000).toFixed(2)} s), ${last.completed.toFixed(2)} s completed in ${(last.elapsed / 1000).toFixed(2)} s. ${rate}.`,
  )
  if (Number.isFinite(last.rtf)) {
    report.push(
      `  - Worker time including audio encoding: ${(last.renderMs / 1000).toFixed(2)} s for ${last.renderedSeconds.toFixed(2)} s generated across ${last.renders} passages including lookahead. Aggregate RTF ${last.rtf.toFixed(4)}.`,
    )
  }
}
report.push('', '## Downloads', 'First successful measurements only; cached reads excluded.', '')
const seen = new Set()
for (const row of (await text('downloads.jsonl'))
  .trim()
  .split('\n')
  .map((s) => JSON.parse(s))) {
  if (row.cached || seen.has(row.file)) continue
  report.push(`- ${row.file}: ${row.size} bytes in ${Math.round(row.ms)} ms`)
  seen.add(row.file)
}
await writeFile('benchmarks/RESULTS.md', report.join('\n') + '\n')
console.log(report.filter((line) => line.includes('short') || line.includes('piper | long')).join('\n'))
