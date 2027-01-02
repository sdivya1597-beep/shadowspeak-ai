# ShadowSpeak AI

[Open ShadowSpeak AI](https://sdivya1597-beep.github.io/shadowspeak-ai/)

Use Chrome with headphones. Tap **Start Shadowing** and allow access. A separate microphone check is optional. Use **Listen** to hear the teacher alone. Select **தமிழ்** to switch languages.

This GitHub Pages edition uses browser speech synthesis and word recognition. Voice availability and timing depend on the device. Word mismatches do not establish pronunciation errors. Phoneme scoring and AI coaching require a separate backend and are disabled here.

Recordings stay in memory for playback. Practice history is saved in this browser. If TinyASR fails to load, you can opt into browser recognition for one attempt. Only that fallback may send speech to its recognition provider. Avoid entering sensitive information.

This repository contains the deployable static site. See THIRD_PARTY.txt for attribution.

## On-device English recognition

TinyASR starts automatically on Start Shadowing and Repeat, including after reload. The English model, VAD and browser runtime download on demand (about 36 MB) and are cached when storage allows. The device processes microphone audio locally in this mode. If browser recognition produced no words, enabling TinyASR can retry that session's buffered audio before you start again. The audio is not sent to the model host. Use headphones to minimize teacher echo.

Model and VAD from [TelegramMessenger/TinyASR](https://huggingface.co/TelegramMessenger/TinyASR). Browser runtime and alternate model host from [tinyasr](https://github.com/dkaraush/tinyasr). See their Apache 2.0 license and third-party notices, including Silero VAD. The model weights and WASM are fetched separately and checked against pinned SHA-256 digests.
