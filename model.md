# Model and inference specification
## Candidates
Primary hypothesis: Kokoro-82M quantized ONNX (Q8, approximately 92 MB weights depending on artifact). Compare FP16, Piper or another maintained lightweight local model, and browser/Android native TTS. Native voices vary and may use network services; verify local availability. Model size is not runtime memory. Kokoro's 82M parameter count does not guarantee mobile performance.

References to verify before pinning:
- https://huggingface.co/hexgrad/Kokoro-82M
- https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
- https://github.com/hexgrad/kokoro
- https://onnxruntime.ai/docs/

Record exact repository revision, artifact names, checksums, model/voice/runtime licenses, sample rate, language support, phonemizer requirements, download size and measured peak memory. Do not assume every voice shares the model license. Use bundled executable dependencies for MV3; verify store policy for downloaded weights and WASM.

## Engine contract
Implement initialize(config, progress), synthesize(chunk, voice, cancellation), listVoices(), capabilities(), dispose(). Output PCM samples or encoded audio plus sample rate, channels and duration; errors are typed. Cancellation may be cooperative; discard stale results using session generation IDs. Use one inference worker initially; avoid parallel inference until measured. WASM CPU baseline; WebGPU optional only when compatible and faster. Android native synthesis-to-file baseline, then test ONNX mobile including phonemization. No remote fallback without opt-in.

## Chunking and scheduling
Keep original offsets, normalized spoken text and chapter IDs. Use Intl.Segmenter or equivalent with abbreviation/code-aware fallback. First chunk one short natural sentence (roughly 10–30 words); subsequent chunks 1–3 sentences or roughly 30–80 words, bounded by verified model input limit. Never split inside identifiers or lose punctuation. Long lines need safe subdivision. Tune with listening tests. Generate first chunk, play immediately, maintain adaptive lookahead, prioritize current seek target, then following chunks. Backpressure when buffer is full. On stop/new source/voice/mode change invalidate pending work. Cache keys include source/chunk hash, normalization version, model revision, voice and synthesis settings. Playback rate should not require regeneration.

## Benchmark protocol
Reference developer machine: Ryzen 7 5800H, RTX 3060 6 GB, 16 GB RAM, Windows 11; confirm actual environment. Also test CPU-only, weaker machine and physical Android device when available. Run identical short, long, code-heavy and mixed inputs for each candidate. At least 10 repeated warm and 10 cached cold runs; report median and p95 (small sample caveat), plus first-download separately. Measure click-to-audible first sample, model load, synthesis wall time, audio duration, RTF, peak memory, CPU/GPU, stalls, cache size and seek latency. Human rating 1–5 for naturalness, pronunciation and continuity; use same text and comparable voices. Save raw JSON/CSV and environment metadata. Never invent results.

RTF = synthesis seconds / generated audio seconds. Sustained generation requires RTF < 1 / playback rate; target headroom. Example: 2 seconds to generate 10 seconds = 0.2 RTF. A 3× player consumes 3 audio seconds per wall second. If generation is slower, prebuffer, reduce speed or offer verified local fallback.

## Selection gate
Prefer best naturalness among candidates meeting startup, throughput, memory, licensing and offline constraints. If none meets targets, present actual tradeoffs and ask user before changing local-first policy. Keep adapter interface so engines can be swapped. Do not train or quantize a new model before profiling existing options.
