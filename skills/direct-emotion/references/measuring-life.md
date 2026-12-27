# Measuring how alive a recording is

One number that rises when a voice moves. Work on 16-bit mono sound, brought down to 8 kHz.

1. Take windows of 40 ms, one every 20 ms. Skip windows quieter than -48 dB.
2. For each window keep its loudness in dB. Find its pitch by autocorrelation between 65 and 440 Hz, and keep it in semitones when the match is above 0.6.
3. Drop pitches more than 11 semitones from the median, because those are octave mistakes.
4. `life = standard deviation of pitch + (95th - 20th percentile of loudness) / 8`

Below about 4.2 a dramatic line sounded read rather than acted to us. That came from 190 recordings of film lines. It isn't a standard, so set your own from your own voices. Working code: https://github.com/LuckysHorizon/prabhav/blob/main/lib/listen.ts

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
