# Verification and acceptance
## Fixtures
Create synthetic or user-approved examples: 100-word prose, 2,000-word academic response, 5,000 and 10,000 words, Python/Java code, shell commands, tables, equations, URLs, Unicode/emoji, English with German terms, empty text, very long sentence, malicious HTML and confidential-looking dummy tokens. Never use real secrets. Golden fixtures contain expected source offsets and normalized text.

| Test | Expected |
|---|---|
| T01 import | Exact original preserved; empty input rejected. |
| T02 chunking | No missing/duplicated spans, safe Unicode boundaries. |
| T03 first audio | Starts before final chunk generated; report warm/cold p95. |
| T04 continuous | 30 min at 2× on reference machine; count stalls and RTF. |
| T05 cached seek | Correct chunk and offset; p95 target 150 ms. |
| T06 uncached seek | Target prioritized, buffering visible, p95 target 2 s. |
| T07 rapid seek/stop | No stale audio or unintended resume. |
| T08 speed | 0.5–3×, no unnecessary resynthesis; pitch checked. |
| T09 voice/mode | Correct cache invalidation; source preserved. |
| T10 offline | After assets installed, network disabled; local narration works. |
| T11 privacy | No source transmission or persistent history in private mode. |
| T12 lifecycle | Extension worker restart and panel closure handled as documented. |
| T13 Android intents | Text accepted, URL distinguished, unsupported selection fallback. |
| T14 Android media | Background, lock screen, audio focus, headset and process recovery. |
| T15 storage | Cap enforced, active audio protected, clear removes data. |
| T16 accessibility | Keyboard, screen reader labels, contrast and focus. |
| T17 failure | Download failure, corrupt model, OOM, unsupported GPU, synthesis error recover gracefully. |

Use unit tests for parser/scheduler/timeline, mocked engine integration tests, real inference benchmarks, browser end-to-end tests and Android instrumentation/manual device tests. Mock tests do not establish actual voice performance. Record OS, browser, runtime, model revision, device, sample count, p50/p95, failures and reproduction commands. Mark each test PASS/FAIL/BLOCKED/NOT RUN with evidence. Release gate: all applicable P0 functional tests pass; performance exceptions explicitly documented and approved. Never mark unrun tests passed.
