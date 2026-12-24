# Mic Check

Record two microphones at once, then switch between them mid-sentence. Both tracks share a playback timeline, so you can compare the same words, pauses, and background sounds without repeating a take.

![Mic Check comparing MacBook Pro and external microphone waveforms with loudness matching enabled](docs/mic-check.jpg)

**Your recording stays in the browser tab.** Starting a new take, refreshing the page, or closing the tab discards it. Each take lasts up to five minutes. There’s no upload or export.

## Run locally

You’ll need Python 3, two microphones, and a browser that can open both inputs at once. There are no packages to install or build steps to run.

On macOS, double-click [Mic Check.command](Mic%20Check.command) in Finder to start the local server and open the app.

To run from a terminal on any platform with Python 3 installed, use these commands.

```sh
git clone https://github.com/niraj-khatiwada/microphone-a-b-test.git
cd microphone-a-b-test
python3 -m http.server 8734 --bind 127.0.0.1
```

Open [Mic Check](http://127.0.0.1:8734/) in your browser. Keep the terminal open while you use the app. Press **Ctrl+C** in that terminal to stop the server.

## Compare two mics

1. Connect both microphones. Click **Record** and allow microphone access. Recording can start as soon as you grant permission.
2. Check the device names on cards **A** and **B**. If you want a different pair, click **Stop**, choose the inputs from the menus, then click **Record** again.
3. Read a sentence and leave a short pause at the end so you can compare room noise. Check that both waveforms respond as you speak.
4. Click **Stop**, then **Play**. Press **A** or **B** or click a card to switch microphones without restarting playback. Use **Space** to play or pause, and drag the slider to revisit a phrase.

### Match loudness

**Match loudness** is on by default. The app estimates perceived loudness across each take, giving less weight to quiet pauses. It lowers the louder track to match the quieter one and shows each adjustment in dB. In the screenshot above, **A 0.0 dB · B −9.7 dB** means the external microphone is turned down by 9.7 dB and the MacBook microphone is unchanged.

Toggle it off during playback to compare the original levels. The adjustment affects playback only. If either track is too quiet to measure, both play at their original levels.

## Troubleshooting

- **Only one microphone appears.** Check that your operating system lists both inputs and that your browser has microphone access. If the browser can’t open both together, try a Chromium-based browser.
- **One track is silent.** Check the selected input, mute switch, cable, and any power or device mode on the microphone. Record a short test after each change.
- **The inputs sound slightly out of sync.** Different devices can introduce different delays. Mic Check switches tracks at the same playback position but doesn’t compensate for hardware latency.
