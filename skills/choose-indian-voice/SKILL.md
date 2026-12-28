---
name: choose-indian-voice
description: >-
  Chooses a Sarvam TTS voice for an Indian language and explains accents, voice IDs and how to audition them. Use this when picking or changing a speaker, when a voice has the wrong accent, when a speaker ID returns 400, when casting characters, or when an app needs a voice picker with previews.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Performing a voice
---

# Choose an Indian voice

A voice ID has three parts: `name_language_manner`, such as `tarun_te_narration`. The middle part is where the voice is at home. Any voice can speak any of the 11 languages, but it carries the accent of its home.

## Steps

1. Start from a voice whose home is the language you need.
2. If there is none, or it doesn't act well enough, take one from a neighbouring language. Hindi voices are common stand-ins.
3. Match the manner to the job: `narration`, `stories` and `suspense` move most between feelings. `customer`, `banking` and `assistant` stay even, which is right for support and wrong for film.
4. Audition with your own hardest line, not with "hello". Use the same line for every voice.
5. Keep the ID in one place in the code, with a second choice beside it.

| Job | Say this in the audition | Listen for |
|---|---|---|
| Film, drama | A joyful sentence, then a hurt one | Does the second sound like a different day? |
| Suspense, bedtime | One whispered sentence | Does it stay a whisper? Voices differ a lot |
| Narration, learning | Two sentences with a name and a year in them | Are both said right? |
| Ads, reels | The offer, in under five seconds | Is the last word clear? |
| Support, banking | An apology and an amount | Is it calm without being cold? |

[references/voices.md](references/voices.md) lists the voices Prabhav offers for each language, with a link to hear each one. Read it when you need an actual ID.

## Get the live list

IDs are renamed and removed. Don't trust a list from memory, this one included. Send a speaker that doesn't exist, and the 400 reply holds every live ID for that model.

```bash
curl -s https://api.sarvam.ai/text-to-speech -H "api-subscription-key: $SARVAM_API_KEY" \
  -H "content-type: application/json" \
  -d '{"model":"bulbul:v4-flash","text":"a","language_code":"te-IN","speaker":"nobody_te_x"}'
```

Leave `speaker` out and you get an English voice, whatever the language is. Always send one.

Each model has its own list. An ID that works on Bulbul can be refused by Sarvam's latest TTS model. Test on the model you will use, and on the fallback too.

## Casting two people

- Pick voices that differ in more than one way, such as age and pace, so they can be told apart without a picture.
- Give both the same home language, or one of them will sound like a visitor.
- Keep the same voice for a character through the whole project.

## Building a voice picker

- Record the previews once and serve them as files. Listening should be free and instant.
- Use the same sentence for every voice in a language, so that people compare voices and not words.
- Show the name, the manner, and the accent when it isn't a native one. Hide the raw ID.
- Play one at a time, and stop when the picker closes.
- Say that the voices are AI voices.

## Tell the person

Offer two or three voices, not twenty. For each: its name, where it is from, one reason, and a link to hear it. Say which you would pick. Let them listen before anything is recorded in full.
