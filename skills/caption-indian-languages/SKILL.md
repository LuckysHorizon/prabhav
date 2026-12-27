---
name: caption-indian-languages
description: >-
  Makes captions and subtitle files (.srt, .vtt) that people can really read in Indian scripts: reading speed, line length by visible letters, splitting, timing, fonts and word-by-word highlighting. Use this when creating, checking or fixing captions, when subtitles are too fast or too long, when Telugu, Hindi or Tamil letters break or show as boxes, or when styling captions for reels.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.0"
  group: Video and sound
---

# Caption Indian languages

## Numbers to use

| What | Aim | Limit |
|---|---|---|
| Reading speed | 17 letters a second | 20 |
| Letters in one caption | 60 to 70 | 84, over two lines |
| Time on screen | 1.5 s or more | 1 s |
| Overlap with the next caption | None | None |

## Count letters as people see them

One visible letter in an Indian script can be several characters: कि is one letter and two characters. `text.length` makes Hindi look twice as long as it is.

```js
const letters = new Intl.Segmenter("und", { granularity: "grapheme" });
const size = (text) => [...letters.segment(text)].length;
```

Use the same tool to cut text or to animate it letter by letter. Cutting between characters breaks letters apart.

## Mend a file

1. Remove overlaps: end each caption when the next one starts.
2. Split long ones at a space, into parts of similar length, and share the time out by length.
3. Give fast ones the quiet time after them.
4. Never change the words to make them fit. If it's still too fast, tell the person.

## Break lines well

Break after punctuation, or before a joining word. Don't leave one word alone on a line, and keep a name or a number together.

## Show the letters

- Load a font for each script. The Noto and Anek families cover Indian scripts. Without one, viewers see boxes.
- Give text more room above and below than Latin needs, about 1.5 of its size. Vowel signs reach far up and down.
- Don't use letter spacing or capitals on Indian scripts. Spacing pulls joined letters apart.
- White text with a dark edge or a dark plate reads on any picture. Keep clear of the bottom fifth on phones, where apps put their buttons.

## For people who can't hear

Add sounds that matter, in brackets: [door slams]. Say who speaks when it isn't clear. Match what is said, so don't tidy it.

Prabhav checks and mends a caption file for free through its connector. See `use-prabhav`.
