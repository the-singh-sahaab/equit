# equit

**Listen to long AI replies with one click.** The app and Chrome extension are called **EchoAgent**.

## Demo

https://github.com/user-attachments/assets/d2f3b247-8010-4142-a542-ec0ed49a075e

## Why I built this

I built this out of pure frustration. I’d ask an LLM a question, get a genuinely useful answer, and then see how far I had to scroll. Halfway through, I’d get bored reading the very thing I’d asked it to explain.

I still wanted the details. I just wanted a button next to **Copy** that said **Echo it**. I’d click it, and the answer would be read out loud to me. That was the whole idea.

## What I use

The **[Chrome extension](apps/chrome-extension)** and **[web app](apps/browser-prototype)** are my priorities. They’re the two versions I’m happiest with.

- **Chrome:** When a reply finishes, click **Echo it** beside Copy to open the side panel and start listening. You can also select a passage, right-click and choose **Echo it — read selection aloud**.
- **Web:** Copy a reply and click **Paste & listen**. Speed up a familiar section, jump back ten seconds or replay a sentence that didn’t quite click.

Both use local speech after a one-time voice download. **Natural** narration reads `## **Next steps**` as “Next steps” and treats a comma as a pause. The original text stays available. Switch to **Full · literal** when the symbols matter.

There’s also an **[Android app](apps/android)**. I’m less happy with that one so far. It accepts shared text, but playback still needs testing on a physical phone. There’s a **[Windows build](apps/windows)** too.

## Try it locally

Use Node.js 26 with npm. From a terminal:

```sh
git clone https://github.com/the-singh-sahaab/equit.git
cd equit
npm ci
npm run assets -- --tokenizer-only
npm run build
npm start
```

**Web app:** Open [127.0.0.1:4173](http://127.0.0.1:4173/), choose **Download voice**, then **Try an example** and **Listen**. Leave the local server running while you use the page.

**Chrome extension:** Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select `dist/extension`. The extension runs independently of the web server. Open EchoAgent from the toolbar and download a voice there too.

To try the reply button, expand **Show “Echo it” beside chat replies**, enable a site where you have permission and refresh the chat. The ChatGPT, Claude and Gemini integrations are experimental and off by default. They’ve been tested on simulated layouts; live pages can change. If the button is missing, use the selection menu or paste the reply.

The build command above needs only a small tokenizer file. Voices download separately from Hugging Face. No EchoAgent account is required, and the web and extension players process your text on your device. Saving the last response is optional.

## Two things I’d like to improve

1. **Image to speech.** When an answer includes a diagram or chart, I want to hear what it shows right where it appears in the explanation.
2. **More natural tables.** Tables still sound mechanical. If a row says `Train | 8:30 AM | Platform 4`, I’d rather hear “The train leaves at eight thirty in the morning from platform four.”

See the [setup and testing guide](RUN.md), [test results and limitations](TESTING-RESULTS.md), and [performance measurements](benchmarks/RESULTS.md). This repository contains source code. Voice weights, generated audio and installers are excluded. Check the [model and dependency terms](TESTING-RESULTS.md#permissions-and-artifact-review) before distributing a build.
