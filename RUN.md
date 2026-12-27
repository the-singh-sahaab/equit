# EchoAgent local prototype

EchoAgent reads the response you supply. The browser builds use English speech models downloaded from Hugging Face with your consent. Narration, navigation and audio generation work locally. No account, payment, microphone or cloud service is needed. This is a private evaluation build. Review `TESTING-RESULTS.md` before relying on it.

## Try the unpacked Chrome extension

For a fresh clone, follow the [quick start](README.md#try-it-locally) to create `dist\extension`. The optional local build collection in `dist\local-evaluation` is generated separately. It contains a Chrome ZIP to extract, a debug APK, an unsigned Windows installer, a portable executable and checksums. These are for private testing only. Run `powershell -NoProfile -File package-local.ps1` after rebuilding all targets to create it.

1. In Chrome, open `chrome://extensions`, switch on Developer mode, select **Load unpacked**, then choose `dist\extension` inside this project. If you already loaded that folder, click **Reload** on EchoAgent. For a ZIP install, extract the updated ZIP first and load the extracted folder. Check for version **0.2.0**. Open EchoAgent from the toolbar.
2. Choose Lessac (Piper, 63.2 MB) or Heart/Bella (Kokoro, 93.4 MB for the pair). Press **Download voice** once. The browser contacts Hugging Face and its file hosts. Your IP address is visible to those services. The installer requests fixed public asset paths with no cookies or referrer. Download progress measures bytes; file verification and model startup take extra time. Cancel or retry as needed.
3. Optional: expand **Show “Echo it” beside chat replies**, enable a permitted site and approve Chrome’s site access prompt. Refresh the chat tab. When the latest reply finishes, click **Echo it** next to its Copy control. It replaces the current player text and starts playback in that window. If you skipped step 2, press **Download voice & listen** once. If Chrome blocks playback, press **Resume**.
4. Without site access, select text on a supported HTTPS page and right-click **Echo it — read selection aloud**. Or paste your text or choose **Try an example**, then **Listen**. `≈` marks estimated times. The buffer shows how much audio is ready ahead of you. At higher speeds you can pause to build up a longer buffer.
5. **Stop** releases playback and queued work. Closing the panel ends the session. Chrome background worker restarts do not own or reset playback. On reopening, use **Resume saved text** only if you chose to save a response. Installed voice files remain in browser storage unless deleted or evicted. Private browsing and disk pressure may evict them.

### Which sites work?

The ChatGPT, Claude and Gemini integrations are experimental. Each is off by default. Chrome grants access to the selected site across its pages. EchoAgent watches for reply controls there and reads the rendered reply only on your click. It does not retrieve the underlying Markdown or the conversation history. Layouts, languages, hidden controls or streaming indicators can affect detection. The automated checks used local examples of each layout. Signed-in sites and the browser permission prompt still need a manual check.

Use the button only where authorized. A browser grant alone does not establish permission under a site's terms; some prohibit programmatic extraction even when a person initiates it. If unsure, leave site access off and paste text you can use. Uncheck a site to revoke access. **Clear all local data** also requests removal of the optional site grants.

### How the words sound

**Natural** is the default. For example, `## **Next steps**` becomes “Next steps” and `You are ready!` becomes “You're ready!” Punctuation guides pauses. Link labels replace destinations and decorative symbols are skipped. Code and formulas can lose detail. Choose **Full · literal** for technical symbols, **Smart** to spell short acronyms or **Skip fenced code** to omit fenced blocks. Compare **Original & spoken text**. Changing voice or narration regenerates audio from your current passage. No links are opened.

After installing the full test assets below, run `node tests/narration.mjs` to generate the same example in three voices: `reports/natural-lessac.wav`, `reports/natural-af_heart.wav` and `reports/natural-af_bella.wav`. Lessac starts faster on the test PC.

## Browser player

From the repository root in PowerShell with Node 26.13.1, after building:

```powershell
npm.cmd start
```

Open `http://127.0.0.1:4173/`. Keep the local server running for the page and its runtime files. It serves static files on this device only. Press Ctrl+C to stop it. Do not double-click `index.html`. The browser, extension and Windows app have separate storage, so install the voice in each one you use.

On the web and Windows, copy a reply and click **Paste & listen**. Allow clipboard access if prompted. The button reads once per click. You can always paste into the text box instead.

## Privacy and troubleshooting

- The text box accepts up to 500,000 UTF-16 code units. Use the original preview to check the imported source. Browser line endings may be normalized during editing. Long single identifiers and uncommon Unicode can sound wrong. This is English narration, with no translation.
- By default the player remembers only voice, volume, speed and installed voice assets. Switching on **Save the last response** stores one unencrypted copy with its position in that browser profile. Turn it off to remove it. **Clear text** resets the current session; **Clear all local data** also removes preferences, saved text and downloaded voices for this origin. Exported WAV files are yours to manage. Export requires all passages to be present in the 48 MiB memory cache at once.
- If setup fails, check disk space and access to `huggingface.co` and `*.hf.co`. A failed checksum rejects the file. Retry installation. If the voice will not start, close other memory-heavy apps or select a smaller voice. No online speech fallback is used.

## Android

The debug APK (Android installation package) is `apps\android\app\build\outputs\apk\debug\app-debug.apk`. Android 8 or later, with an installed offline English system text-to-speech (TTS) voice, is required. Install only on a test device you control. In a source app use Share → EchoAgent or the selected-text action where supported. Paste works when sharing is unavailable. Shared links are addresses only. Review and press Listen. Stop or swipe away to end playback. The app uses private temporary audio files and cleans them on stop/startup. A crash can leave audio until the next start. System TTS runs outside the app; verify the installed engine offline before using sensitive text. The emulator test model is separate from the installed player.

## Windows

The portable test executable is `apps\windows\src-tauri\target\release\echoagent.exe`. The unsigned current-user installer is under `target\release\bundle\nsis` in the same project. Both require an existing Microsoft Edge WebView2 runtime. Windows may warn about unsigned builds. Do not disable security protections. The clipboard button reads text only on demand. A shortcut such as `Ctrl+Shift+E` configured under Privacy & storage focuses the player until removed or the app closes. Nothing monitors the clipboard.

## Rebuild and verify

From this directory. The first assets command fetches all comparison weights for development, about 320 MB. These stay under `models`; production builds include the tokenizer and local executable dependencies, not the voice weights. `npm.cmd ci` recreates dependencies from the lock file.

```powershell
npm.cmd ci --no-fund --no-audit
npm.cmd run assets
node_modules\.bin\playwright.cmd install chromium --no-shell
npm.cmd run check
npm.cmd test
npm.cmd run build
powershell -NoProfile -File tests/clean-build.ps1
npm.cmd run e2e
node tests/panel.mjs
node tests/echo-it.mjs
node tests/narration.mjs
node tests/recovery.mjs
node tests/voices.mjs
node tests/controls.mjs
node tests/long-input.mjs
npm.cmd audit
```

`npm.cmd run build` recreates `dist/web` and `dist/extension`. Do not place custom files there. Chrome 159 is used for model measurements, Chromium 161 for extension tests. One intentional failed request per browser is part of recovery testing.

```powershell
powershell -NoProfile -File benchmarks/native.ps1
node benchmarks/web-native.mjs
node benchmarks/run.mjs 10 quantized piper fp16
node benchmarks/player.mjs
node benchmarks/startup.mjs
node benchmarks/player.mjs --soak
python benchmarks/resources.py
node benchmarks/report.mjs
```

Allow substantial time for the full single-thread matrix; run benchmarks separately on an idle machine. `CASE` limits to `short`, `long`, `mixed` or `code`. Set `$env:THREADS='4'` before `node benchmarks/run.mjs 10 piper` for the parallel comparison. Remove these temporary environment settings before running the baseline. The resources script needs Python with psutil 7.2.2. Results and raw data: `benchmarks/RESULTS.md`, `benchmarks/*.json*`.

Android requires JDK 21, Android SDK 36 and platform tools. Use the project's Gradle wrapper. `android-input.mjs` prepares synthetic pronunciation data and a model only for the test package. Rerun after cleaning Gradle outputs.

```powershell
node benchmarks/android-input.mjs
Push-Location apps/android
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug :app:assembleDebugAndroidTest --no-daemon --max-workers=1
Pop-Location
```

The following install commands are for an isolated **test emulator** on port 5582, never a personal device without approval.

```powershell
adb -s emulator-5582 install -r apps/android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5582 install -r apps/android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
powershell -NoProfile -File tests/android-smoke.ps1
adb -s emulator-5582 shell am instrument -w local.echoagent.test/androidx.test.runner.AndroidJUnitRunner
adb -s emulator-5582 logcat -d -s EchoBenchmark:I
```

Windows needs Rust 1.101.0 (MSVC x64), Visual Studio C++ tools, WebView2 and the web build above. The Tauri command creates a Nullsoft Scriptable Install System (NSIS) installer.

```powershell
Push-Location apps/windows
$env:CARGO_BUILD_JOBS='3'
..\..\node_modules\.bin\tauri.cmd build --bundles nsis -- --locked --quiet
Pop-Location
node tests/windows.mjs
```
