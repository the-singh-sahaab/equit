# Local test output

Follow [Rebuild and verify](../RUN.md#rebuild-and-verify) to install the full test assets, build the players and run the checks. The quick start downloads only the tokenizer; tests that synthesize speech also need the local weights from `npm run assets`.

The browser tests write screenshots and JSON results here. `node tests/narration.mjs` exports three WAV samples from the same example. Benchmark scripts write their own raw data under `benchmarks/`. These outputs are kept out of Git.

See [test results](../TESTING-RESULTS.md) and the [benchmark summary](../benchmarks/RESULTS.md) for the recorded development runs.
