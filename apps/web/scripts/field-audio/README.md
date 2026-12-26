# Flight effects library

The sandbox loads [24 flight effects](../../public/sandbox/audio/field/manifest.json) on demand. Each manifest entry names a local MP3, the start and duration in decoded seconds, a loop flag and a linear trim. A pair of offsets can address the same file. Always replace the manifest and encoded files together.

## Sources and edits

All sounds in this library come from six original stereo OpenAI Sound reels made for Gravity Engine. The masters are 48 kHz, 16-bit PCM. [The mix recipe](master.py) records the exact cuts, filters, layer weights, timing and encoding parameters. The source reels stay private and are unnecessary for running or testing the game.

| Source reel | Length | Treatment |
| --- | ---: | --- |
| aircraft.wav | 52 s | Isolate the windscreen rush, pressure buffet, loose hardware and plasma roar. Remove subsonic energy while preserving the low end of the pressure layer. |
| weather.wav | 66 s | Filter hum from the wind. Use rain, drift, eddies and a low roll to support canopy, water and thunder layers. |
| canopy.wav | 38 s | Layer bright ice taps with a slowed second pass. Separate dry abrasive grit from the more rounded bow wash. |
| works.wav | 42 s | Separate the wide, distant apron from the drive chain and the narrower hydraulic servo. |
| impact.wav | 35 s | Trim the first strike, shorten the rebound delay and layer strut movement. Retain the tail of the crash and splash. Let the second thunder front decay independently. |
| fittings.wav | 26 s | Isolate the clank, flex, closing gate, latch, strut, chain and thermal pop. Keep the gate stereo. Pack six small mechanical hits into a mono file for positioning around the pilot. |

The twelve stereo loops use distinct periods. Each period spans whole MP3 frames at 32 kHz and whole output samples at 44.1 and 48 kHz. A correlation-weighted crossfade handles the internal splice. A 120 ms lead and 192 ms tail repeat the signal around each playback seam, away from the file boundary. Short hits have 120 ms of quiet on both sides, including between adjacent cues. The loop target is −19 dBFS RMS and the transient target is −2.5 dBFS peak before encoding.

## Verify the release

From the repository root, with the web package installed and Chrome available, run

```sh
node --test apps/web/tests/field-audio.test.mjs
node apps/web/scripts/field-audio/verify.mjs
```

The first check validates the catalog, file inventory, padding, timing and two megabyte transfer budget. The second decodes every file into offline browser audio contexts. At three playback rates it compares the actual wrap against a second source playing straight through the matching guard. It also checks peak headroom, onset and tail times and decoded memory.

The 17 MP3 files total 1,956,304 bytes. With the manifest and credits, the library takes 1,959,901 bytes. Chrome measured the following across 72 stereo wrap comparisons and 24 one-shot decodes.

| Output rate | Decoded channel samples | Highest peak | Latest attack | Worst wrap error relative to continuous playback |
| --- | ---: | ---: | ---: | ---: |
| 44.1 kHz | 9,867,593 | −1.95 dBFS | 23.7 ms | −145.3 dB |
| 48 kHz | 10,740,249 | −2.09 dBFS | 23.7 ms | −143.8 dB |

These are signal and playback tests. The final mix still warrants a listening pass on speakers and headphones, especially for repeated weather, arrival and hangar transitions.

## Remaster from source

With the six source files named as above in a private folder, run the recipe into a new output directory. It was checked with Python 3.13, NumPy 2.5.5, SciPy 1.18.1 and FFmpeg 7.1.1 with libmp3lame. Only the mastering tool needs Python and FFmpeg.

```sh
python3 apps/web/scripts/field-audio/master.py "$REELS" "$NEW_OUTPUT"
node apps/web/scripts/field-audio/verify.mjs "$NEW_OUTPUT"
```

Keep the WAVs outside the public directory. For new cues, choose a unique playback period or an isolated transient, update the script and matching mixer keys, and check the encoded result before shipping it.
