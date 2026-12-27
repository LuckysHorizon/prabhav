---
name: write-for-the-ear
description: >-
  Prepares text so an Indian-language TTS voice says it correctly: numbers, prices, dates, phone numbers, abbreviations, brand names, mixed Hindi-English or Telugu-English, punctuation and script. Use this before sending any text to text to speech, or when a voice mispronounces words, reads digits wrongly, spells out names or pauses in odd places.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.0"
  group: Performing a voice
---

# Write for the ear

A voice says what is on the page. Fix the page first.

## Rules

- **Native script.** Write Telugu in Telugu letters, not `nenu vastunna`. A line in the wrong script sounds foreign.
- **English words people really use** go in the same script: फ़ोन, টাইম, ఆఫీస్. Short capital names such as AI, OTP and GST can stay as they are.
- **Numbers as words** when it matters how they are said. ₹499 becomes "four hundred and ninety-nine rupees" in the language of the line. Phone numbers and codes are said digit by digit, in groups.
- **Dates and times** the way people say them: "evening at half past six", not 18:30.
- **One thought to a sentence.** Up to about 15 words. If you need to breathe while reading it aloud, split it.
- **The strongest word last.** That is where the voice lands.
- **Punctuation is timing.** A comma is a short breath and a full stop a longer one. Three dots hold a moment. More of them don't add more.
- **No markup.** Remove `*`, `_`, `#`, brackets, links, bullets and emoji. A voice may read them out.

## Clean it in code

```js
const clean = (text) => text.replace(/https?:\S+/g, "").replace(/[<>[\]{}*_#]/g, " ").replace(/\s+/g, " ").trim();
```

Clean the person's text first, then add your own emotion tags. In the other order you remove the tags, or let a stranger's text add its own.

## Check before you pay

- Letters of the expected script are there: `/\p{Script=Telugu}/u.test(text)`.
- No second Indian script has slipped in. Models sometimes drop a Devanagari word into a Gujarati line.
- More than half the words aren't in Latin letters, unless the line is English.
- The length is within the model's limit. Split at a sentence, never inside one.

## Names said wrong

Spell the name by its sound in the script of the line, and keep a small list of fixes for each project. If your model supports pronunciation dictionaries, put it there instead.
