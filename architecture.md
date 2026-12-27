# Architecture
## Flow
User text → immutable source → parser → normalized blocks → chapter/chunk index → priority scheduler → TTS worker → bounded audio cache → playback engine → UI. Seek requests return to scheduler; progress maps to chunk ID and local offset.

## Repository proposal
```
apps/browser-prototype/
apps/chrome-extension/
apps/android/
apps/windows/
packages/contracts/
packages/text-processing/
packages/scheduler/
packages/tts-web/
packages/player-web/
packages/test-fixtures/
benchmarks/
docs/
```
Create platform folders only when work begins. TypeScript + React + Vite for web, Kotlin + Compose + Media3 for Android, Tauri + React/Rust for Windows subject to validation. Shared JSON schemas and golden fixtures; do not pretend TypeScript runs natively on Android.

## Data contracts
Session: id, sourceText, sourceHash, createdAt, mode, voiceId, modelRevision, privacyMode, chapters, chunks. Chapter: id, title, sourceStart, sourceEnd, firstChunkId. Chunk: id, chapterId, sourceStart, sourceEnd, spokenText, estimatedDurationMs, actualDurationMs nullable, cacheKey nullable, state. Define offsets as UTF-16 code units across platforms; validate Unicode boundaries. Playback: sessionId, chunkId, offsetMs, rate, volume, desiredPlaying, generationId. Cache metadata: byteSize, lastAccess, sampleRate, duration, key. Use versioned schemas and migration tests.

## State and concurrency
Player states idle, initializing, buffering, playing, paused, seeking, ended, error. Chunk states pending, queued, generating, ready, failed. One active session; generation token prevents late results from playing after seek or stop. On pause preserve position and optionally buffer up to limit. On seek preserve desired play state. Retry bounded; expose actionable failure. Revoke object URLs and release audio buffers. Use measured duration for ready chunks and estimates elsewhere. Keep stable chunk anchor when timeline estimates change; no jumping current speech. Highlight sentence/chunk, not word unless alignment is actually available.

## Platform boundaries
Chrome: MV3 service worker handles events, side panel UI, dedicated worker for inference in a suitable extension document, persistent playback context if needed. Validate offscreen lifecycle and restore state after termination; do not assume permanent service worker. Explicit paste first, optional context menu only after policy review. No broad host permissions in MVP.
Android: receive intents, validate payload, foreground preview, synthesize files asynchronously, Media3 queue and MediaSessionService for background playback. Audio focus, noisy headset events, notification permissions and service declarations per target SDK. Private app storage; no accessibility service.
Windows: explicit paste/clipboard action, local inference, configurable shortcut, no global monitoring. Validate Tauri runtime and packaging before implementation.

## Storage
24 kHz mono PCM16 ≈2.88 MB/minute. Proposed persistent cache cap 200 MB (only opt-in), LRU eviction excluding active chunk and immediate lookahead. Private mode uses bounded ephemeral memory or temporary files cleaned on stop/exit/startup. IndexedDB for opt-in web audio/history, Chrome storage for non-sensitive preferences, Room/DataStore on Android. No source in logs.
