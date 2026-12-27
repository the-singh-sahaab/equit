# Product requirements — EchoAgent
Version 0.1 | Proposed baseline

## Problem and audience
AI responses can be long, technical and tiring to read. Users need to listen while working, commuting or reviewing material, without waiting for the entire recording. Target developers, students, researchers and general AI users. Support text from ChatGPT, Claude, Gemini, Copilot and other sources through explicit user input; no claim of official integration.

## Scope and priorities
P0 = required for first usable Chrome release; P1 = subsequent beta; P2 = later platform or optional feature. MUST denotes acceptance requirement. SHOULD denotes target with documented exceptions.

| ID | Priority | Requirement and acceptance |
|---|---|---|
| R01 | P0 | Paste plain text or Markdown explicitly; preview exact source; reject empty input with helpful message. |
| R02 | P0 | Preserve original text and order. Default full narration must not silently omit content. Formatting and pronunciation transformations are traceable. |
| R03 | P0 | Split at sentence/paragraph boundaries, generate first playable chunk without waiting for the whole document. |
| R04 | P0 | Play, pause, resume, stop, volume, ±10-second controls and seek bar. Stop cancels queued work. |
| R05 | P0 | Seek to cached audio immediately; prioritize synthesis at uncached target, indicate buffering and resume only if previously playing. |
| R06 | P0 | Playback speeds 0.5–3×, including 0.75, 1, 1.25, 1.5, 2 and 2.5; preserve pitch where supported. Warn if synthesis cannot keep up. |
| R07 | P0 | Show elapsed, estimated total and buffered regions; distinguish estimates from measured durations. |
| R08 | P0 | Voice selection from verified supported voices; changing voice invalidates incompatible audio. |
| R09 | P0 | Local model download progress, cancellation, retry and offline operation after installation of all assets. |
| R10 | P0 | Chrome side panel with paste-and-play; playback state survives service worker restart. |
| R11 | P0 | Private session by default; no persistent source/audio history unless opted in. Clear all local data and cancel playback. |
| R12 | P1 | Chapters from headings, previous/next chapter and sentence navigation; highlight current sentence. |
| R13 | P1 | Full, smart and skip-code modes. Explicit user choice for omission. Smart mode deterministic and non-hallucinatory. |
| R14 | P1 | Handle tables, links, numbers, acronyms, equations, code, error logs and mixed Markdown. Preserve source view. |
| R15 | P1 | Optional listening history, resume by stable chunk ID and offset; bounded cache. |
| R16 | P1 | User-selected text context menu where permitted; embedded response action only after policy review. |
| R17 | P1 | Android paste, ACTION_SEND text/plain and ACTION_PROCESS_TEXT where supported. Distinguish shared URLs from actual text; never fetch silently. |
| R18 | P1 | Android background audio, notification, lock-screen, headset controls, audio focus and interruption handling. |
| R19 | P2 | Windows app with explicit clipboard import and optional user-configured global shortcut. |
| R20 | P2 | Optional export of completed audio; cross-device sync only after explicit design approval. |

## User journeys
First run: open player → see model size and privacy explanation → consent to download → progress → paste response → play. Subsequent run: paste → first chunk plays → remaining chunks generate concurrently. Seeking: drag timeline → cached audio plays or target chunk is generated → show updated location. Failure: retain source, explain error, offer retry or supported local fallback. Android: copy or share selected text → preview → play → background controls.

## Non-functional requirements
- N01: warm first audio p95 ≤1 s aspirational; cached cold start p95 ≤3 s aspirational, measured separately from first download. Never promise before benchmark.
- N02: RTF <0.5 for sustainable 2× playback, preferred ≤0.4; for 3× preferred ≤0.25. On slower hardware disclose limitation and allow prebuffering.
- N03: cached seek p95 ≤150 ms target; uncached seek p95 ≤2 s target. No fabricated precise timestamps for unsynthesized text.
- N04: target 20–40 seconds of lookahead, adaptive to speed and memory; no unbounded queues.
- N05: support 10,000-word input without UI freeze; test 30-minute continuous playback at 2× on reference hardware.
- N06: keyboard-accessible controls, visible focus, screen-reader labels, adequate contrast, reduced motion.
- N07: no required backend, microphone, login, telemetry or paid service. No network transmission of source by default.
- N08: bounded storage, recoverable errors, dependency versions pinned, reproducible build and tests.

## Out of scope for initial release
Voice cloning, model training, live conversation scraping, automatic cloud summarization, accounts, subscriptions, cross-device sync, iOS and simultaneous development of three platforms. No accessibility scraping or silent clipboard monitoring.

## Release gate
All P0 functional tests pass, actual benchmark report exists, privacy/network audit passes, and installation instructions work on a clean environment. Performance misses must be disclosed with mitigation and user approval before claiming readiness.
