# UI and interaction specification
## Player layout
Header: EchoAgent, source label if user supplied, local/offline status. Input: paste area, preview, clear, play. Main player: title derived deterministically from first heading or first sentence, current sentence, timeline with buffered regions, elapsed/estimated total, previous/next chapter, ±10 seconds, play/pause, stop, speed, volume, voice and narration mode. Chapter list and settings below. Avoid fake waveform; render actual amplitude only when available.

## Behaviour
First run explains download size and local processing, with progress and cancel. During initialization show loading, not playing. During seek show target chapter and buffering. While paused seek must not unexpectedly resume. Rate changes preserve pitch where supported and update remaining wall time. Changing voice/mode warns that cached speech may regenerate; preserve source anchor. End of response shows replay. Errors provide retry and clear explanation. Keep original text available even in skip mode.

## Accessibility
All controls keyboard accessible with meaningful labels, focus rings, ARIA state and live status announcements without excessive chatter. Slider supports arrow keys; show numeric position. Do not rely solely on color for buffered status. Responsive narrow Chrome side panel and Android portrait; respect reduced motion and system theme. Use Android media controls for lock screen. No unsolicited autoplay on imported sensitive text; explicit Listen action may start playback.

## Copy examples
“Preparing your voice model — first-time download.” “Playing while the next section is being prepared.” “This part is not ready yet. Generating it now.” “Total duration is estimated until all audio is generated.” “This device cannot generate speech fast enough at 3×. Try a slower speed or wait for buffering.”
