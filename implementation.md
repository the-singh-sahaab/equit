# Execution roadmap
Execute sequentially in one ongoing assignment, not one enormous untested commit. Continue automatically after each passing gate. Estimates are planning assumptions (roughly 14 part-time weeks through Android beta); actual duration depends on results and access.

| Phase | Work | Gate |
|---|---|---|
| 0 | Inspect workspace, tools, hardware; verify dependencies and licenses; benchmark Kokoro Q8, alternative and native baseline; test Android input feasibility if device available. | Reproducible benchmark and model decision, or explicit blocker. |
| 1 | Scaffold web prototype, contracts, parser, worker, engine adapter, queue, cache and incremental playback. | 5,000-word response starts before full synthesis; unit tests pass. |
| 2 | Implement seek, speed, pause, stop, timeline estimates, error recovery, accessibility and voice selection. | Player integration tests including rapid seek and stale results pass. |
| 3 | Package MV3 side panel, explicit paste, preferences, lifecycle recovery and offline assets. | Clean unpacked install, no unnecessary permissions, offline and restart tests. |
| 4 | Add chapters, technical narration modes, highlighting and optional history. | Golden fixtures verify no silent omissions in full mode. |
| 5 | Android Kotlin app, intent handling, native TTS baseline, ONNX evaluation, Media3 service and lock-screen controls. | APK build and physical device tests; document any unavailable tests. |
| 6 | Beta hardening, battery/memory tests, privacy audit, docs, release packages. | Acceptance matrix and known limitations; no publication without approval. |
| 7 | Windows desktop feasibility and implementation using validated core. | Local installer, explicit input, playback and security tests. |

## Execution discipline
At each phase: inspect existing code → define acceptance tests → implement smallest working slice → run lint/typecheck/tests/build → inspect failures → fix → update progress and decisions → continue. Use small reversible changes. Do not delete existing user work. If a dependency or environment blocks one task, continue independent work and ask a focused question. No fake success or endless retries. Produce actual commands for the detected OS and package manager, not invented commands. Pin versions and document install steps after verification.

## First concrete deliverables
A benchmark runner with raw results; standalone browser player; installable unpacked extension; test report; Android APK if toolchain available; Windows build if environment permits. Store publication, signing credentials and paid infrastructure require approval. If full roadmap cannot finish in one agent session, persist exact resume point and remaining work; do not claim background execution.
