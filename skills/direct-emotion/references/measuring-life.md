# Measuring how alive a recording is

One number that rises when a voice moves. Work on 16-bit mono sound, brought down to 8 kHz.

1. Take windows of 40 ms, one every 20 ms. Skip windows quieter than -48 dB.
2. For each window keep its loudness in dB. Find its pitch by autocorrelation between 65 and 440 Hz, and keep it in semitones when the match is above 0.6.
3. Drop pitches more than 11 semitones from the median, because those are octave mistakes.
4. `life = standard deviation of pitch + (95th - 20th percentile of loudness) / 8`

Below about 4.2 a dramatic line sounded read rather than acted to us. That came from 190 recordings of film lines. It isn't a standard, so set your own from your own voices. Working code: https://github.com/LuckysHorizon/prabhav/blob/main/lib/listen.ts

## Two more numbers worth keeping

- **voiced**: the share of loud-enough windows where a pitch was found. Under about 0.55 a whisper is still a whisper. Plain speech is 0.6 to 0.95.
- **level**: loudness in dB, without the pauses. Use it to bring whispers to about -21 dB.

Judge each feeling by what it should do. Ask a whisper for a low `voiced`, not for `life`. Accept `life` of 3.4 from a cold voice, which is meant to hold still.

## What it can't tell you

It measures movement, not beauty, accent or the right feeling. A sob raises it by itself. Let someone who speaks the language listen before you choose a voice for good.

## What we found in Telugu, December 2026

Sarvam's latest TTS model, the same lines in each voice, one or two takes each.

| Question | Result |
|---|---|
| Does `temperature` 0.95 act more than 0.6? | No. Three voices rose by less than 0.3 and one fell |
| Which feeling is flattest? | Sad, at 2.4 to 4.4 in nearly every voice |
| Do dots and pauses help a sad line? | No. 3.2 to 4.1, against 3.2 to 4.3 without |
| Does `[SIGH]` with pauses help? | Yes for two voices of three: 4.3 to 5.7. No real change for the third |
| Does `[CRY]` help? | Mostly: 3.4 to 7.0 |
| Do Telugu's own voices act as well as Hindi ones? | About the same movement, without the accent |

These are small samples. Treat them as a place to start.

## Cold, whispers and turns, December 2026

Four voices, two Telugu and two Hindi. Semitones and dB are against the same voice saying the line with no tag.

Cold threats, two lines in each voice:

| How | Telugu, life | Telugu, pitch | Hindi, life | Hindi, pitch |
|---|---|---|---|---|
| `<angry>` for the whole line | 5.2 | +4.4 | 4.7 | +5.0 |
| No tag, low and slow | 4.5 | -3.2 | 4.2 | -1.4 |
| No tag, then `<angry>` on the last beat, low | 6.0 | -0.3 | 4.8 | +1.6 |
| `<whisper>`, then no tag, low | 5.5 | -3.8 | 5.4 | +0.1 |

A whisper of four sentences, as the share of voiced sound in each quarter:

| Voice | All in one request | Each sentence alone |
|---|---|---|
| pooja_te_conversation | 0.09, 0.63, 0.72, 0.82 | 0.16, 0.27, 0.67, 0.60 |
| tarun_te_narration | 0.31, 0.61, 0.81, 0.64 | 0.11, 0.16, 0.39, 0.31 |
| simran_hi_latenight | 0.02, 0.38, 0.25, 0.50 | 0.46, 0.29, 0.06, 0.05 |
| mukul_hi_suspense | 0.14, 0.30, 0.67, 0.63 | 0.21, 0.18, 0.18, 0.05 |

Alone is better in most cases, not in all. That is why it is worth measuring each clip and trying once more.

Other results from the same week:

- A pause at a turn: 0.21 s after a space, 0.41 s after a blank line.
- `<sad>` for one Telugu line: 3.6 plain, 4.8 with a sigh, 4.5 with broken words, 5.0 with both.
- `[CRY]` with broken words reached 5.4, but made the line almost ten seconds long.

One or two takes of each. Nobody who speaks Telugu or Hindi has judged these yet.
