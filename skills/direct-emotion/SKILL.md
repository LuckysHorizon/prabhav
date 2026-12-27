---
name: direct-emotion
description: >-
  Makes Sarvam's latest TTS model act instead of read: emotion tags, beats, laughs, sighs and sobs, pace and pitch, and how to measure and retry a flat recording. Use this when speech sounds flat, robotic, weak or emotionless, when a line must sound angry, sad, afraid, joyful, whispered or shouted, or when directing film dialogue, stories, trailers, ads and voice-overs in Indian languages.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.0"
  group: Performing a voice
---

# Direct emotion

This is for Sarvam's latest TTS model, which understands tags inside the text. Read its ID from an environment variable such as `SARVAM_TTS_MODEL`, and never write the ID into code or documents. Bulbul, the public model, has no emotion tags. Never send it any.

## Steps

1. **Split the line into beats.** A beat is a stretch with one feeling, usually 3 to 10 words. A line of 20 words has two or three.
2. **Give every beat a tag.** Untagged text is read out, not acted.
3. **Change something between beats.** The turn is what people feel. One tag for a whole line sounds flat even when the tag is right.
4. **Send the whole line in one request.** Joining separate recordings makes the pitch jump, like two different people.
5. **Measure it, and record once more if it is flat.**

```text
<angry>నువ్వు మందితో వచ్చావ్...</angry> <whisper>నేను నీ టైమ్‌తో వచ్చా.</whisper>
```

## Tags

| You want | Tag |
|---|---|
| Cold, controlled threat | `<angry>` with a lower pitch |
| Warm, friendly, proud | `<happy>` |
| Joy, excitement | `<happy>`, with a `[LAUGH]` if it's earned |
| Hurt, loss | `<sad>`, starting with `[SIGH]` or `[CRY]` |
| Rage | `<angry>`. After a cold beat use `<shout>`, or the change isn't heard |
| Fear | `<fear>` |
| Doubt | `<confused>` |
| A secret, menace, closeness | `<whisper>` |
| Command, crowd, sport | `<shout>` |

Close each tag before you open the next. The last one can stay open. Sounds go inside the tag, before the words: `<sad>[SIGH] ఎవరూ ఫోన్ ఎత్తలేదు.</sad>`

## Settings

- `pitch`: for cold, angry and shouted lines, -0.2 for a man and -0.1 for a woman. Anger lifts a voice until it turns shrill, and lowering it keeps the weight. Otherwise 0.
- `pace`: 0.9 for held-back lines, 1 for normal, 1.12 for a rush.
- `temperature`: leave it out. Going from 0.6 to 0.95 changed nothing we could measure.

## Sadness needs a sound

Plain `<sad>` was the flattest feeling in almost every voice we measured. Dots and pauses didn't help. A sigh or a sob did. Use `[SIGH]` when the person holds it in, and `[CRY]` only when they can't. Once a line is enough.

## Check for a flat recording

Measure how much pitch and loudness move, and record a second time when they barely do. Keep the better one. Stop at two, because every try costs money. [references/measuring-life.md](references/measuring-life.md) has the measure, our threshold and what we found. Read it when you build this check, or when you choose between voices.

Calm narration is meant to be calm, so don't retry it.

## Gotchas

- The model can add or lose words. Send the recording to speech to text and compare before you publish it.
- A recording much longer than its text usually means that the voice wandered. Prefer the shorter take.
- If you fall back to Bulbul when the main model is busy, all emotion is lost. Tell the user, so they can try again later.
- Capital letters, exclamation marks and stage directions in brackets don't direct the voice. Tags do.
