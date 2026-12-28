---
name: direct-emotion
description: >-
  Makes Sarvam's latest TTS model act instead of read: emotion tags, beats, laughs, sighs and sobs, pace and pitch, and how to measure and retry a flat recording. Use this when speech sounds flat, robotic, weak or emotionless, when a line must sound angry, sad, afraid, joyful, whispered or shouted, or when directing film dialogue, stories, trailers, ads and voice-overs in Indian languages.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Performing a voice
---

# Direct emotion

This is for Sarvam's latest TTS model, which understands tags inside the text. Read its ID from an environment variable such as `SARVAM_TTS_MODEL`, and never write the ID into code or documents. Bulbul, the public model, has no emotion tags. Never send it any.

## The quick way

[scripts/perform.mjs](scripts/perform.mjs) does everything on this page: tags, settings, separate whispers, the check, one retry and the join. It needs Node 20 and nothing else. Write the line as beats:

```json
{ "language": "te-IN", "voice": "tarun_te_narration", "speaker": "man", "delivery": "open",
  "beats": [{ "text": "నువ్వు మందితో వచ్చావ్.", "emotion": "cold" }, { "text": "నేను నీ టైమ్‌తో వచ్చా.", "emotion": "cold" }] }
```

```bash
node scripts/perform.mjs line.json --dry     # shows the requests, spends nothing
node scripts/perform.mjs line.json out.wav   # performs it, and reports what it measured
```

If a clip comes back with `"good": false`, it has already been recorded twice. Change the words or the beats before you pay for a third.

## Steps, when you write your own

1. **Split the line into beats.** A beat is a stretch with one feeling, usually 3 to 10 words. A line of 20 words has two or three.
2. **Choose a feeling for each beat that the words can carry.** A tag can't make "the shop opens at nine" tragic. Change the words first.
3. **Turn once.** The change is what people feel. One tag for a whole line sounds flat, and four turns sound mad.
4. **Put a blank line at the turn.** It gives a pause about twice as long as a space does. Leave it out when the words should tumble.
5. **Send the beats together, except whispers.** See below.
6. **Measure, and record once more if it isn't right.** Then check the words.

## Tags

| You want | Write |
|---|---|
| Cold, controlled threat | No tag, `pitch` -0.25, `pace` 0.92. Put `<angry>` on the last beat only |
| A threat said close to the ear | `<whisper>` in its own request, then the cold beat |
| Warm, friendly, proud | `<happy>` |
| Joy, excitement | `<happy>`, with a `[LAUGH]` if it's earned |
| Hurt, loss | `<sad>[SIGH] …`, or `[CRY]` when they can't hold it in |
| Rage | `<angry>`, short sentences |
| Fear | `<fear>` |
| Doubt | `<confused>` |
| A secret, closeness | `<whisper>`, one sentence to a request |
| Command, crowd, sport | `<shout>`, a few words only |

Close each tag before you open the next. The last one can stay open. A sound goes inside the tag, exactly where it should be heard, and has no closing tag: `<sad>[SIGH] ఎవరూ ఫోన్ ఎత్తలేదు.</sad>`

## Three things that surprised us

**Cold isn't angry.** With `<angry>`, quiet threats came out about five semitones higher than the same voice speaking plainly. That is heat, not menace. Said plainly, low and slow, with the last beat hardening, they stay low and still move.

**A whisper doesn't last.** By the second sentence of a request the voice starts talking again, and repeating the tag doesn't stop it. A shout that follows a whisper in the same request can come out whispered. Send each whispered sentence alone, then join them with about 0.3 s between. A whisper has no pitch, so the join can't be heard. Bring the clips to the same loudness, because some come back too quiet for a phone.

**Sadness needs a sound.** Plain `<sad>` was the flattest feeling in almost every voice. Three dots alone don't help. A sigh does, and so do words that break: "ఎవరూ... ఎవరూ ఫోన్ ఎత్తలేదు." Write that repeat only when the words are yours to change.

[references/measuring-life.md](references/measuring-life.md) has the numbers. Read it when you choose between voices, build your own check, or want to know how far to trust this page.

## Settings

- `pitch`: -0.25 for cold. For anger and shouting -0.2 for a man and -0.1 for a woman, because anger lifts a voice until it turns shrill. Otherwise 0.
- `pace`: 0.9 for held-back lines, 1 for normal, 1.12 for a rush.
- Loud and quiet: the model makes everything but a whisper about equally loud. For a shout that feels big, turn the beats around it down by 3 or 4 dB afterwards.
- `temperature`: leave it out. Going from 0.6 to 0.95 changed nothing we could measure.
- `speech_sample_rate`: 24000 is enough. 48000 held no more detail.

## Example

Before, one feeling and one request:

```text
<angry>ఎవరికీ చెప్పకు. వాళ్ళు మనల్ని చూస్తున్నారు. పరిగెత్తు!
```

After, three requests, joined:

```text
<whisper>ఎవరికీ చెప్పకు.
<whisper>వాళ్ళు మనల్ని చూస్తున్నారు.
<shout>పరిగెత్తు!
```

## Before you hand it over

- [ ] Send the recording to speech to text and compare the words. The model can add or lose some.
- [ ] Its length fits the text. A much longer take usually means that the voice wandered.
- [ ] Each request is under 500 characters, tags included.
- [ ] No stage direction, bracket or tag from another service is left. The voice reads those aloud.
- [ ] If Bulbul stood in because the main model was busy, you told the person that the emotion is lost.
- [ ] Someone who speaks the language has heard it. Numbers can find a flat take. They can't find a wrong one.

Calm narration is meant to be calm, so don't retry it for being even.
