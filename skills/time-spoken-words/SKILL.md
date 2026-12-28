---
name: time-spoken-words
description: >-
  Turns speech in 23 Indian languages into words with exact start and end times using Sarvam Saaras, including long recordings, mixed languages, unknown languages, names and separate speakers. Use this for captions, transcripts, cutting video by its words, finding who speaks when, or when transcripts lose words, misspell names or drift out of time.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Video and sound
---

# Time spoken words

## One request

`POST /speech-to-text`, as a form:

| Field | Value |
|---|---|
| `file` | WAV, 16-bit, one channel. 16 kHz is enough |
| `model` | `saaras:v4` |
| `mode` | `transcribe`. Use `codemix` when people mix English in and you want it kept in English letters |
| `language_code` | The language, or `unknown` to have it found |
| `timestamp_granularity` | `word` |
| `keyterms` | A JSON list of names to listen for |

## Longer than 30 seconds

1. Look at each stretch between 20 and 28 seconds, and cut at its quietest tenth of a second. A cut inside a word loses it on both sides.
2. Send the pieces at the same time.
3. Add each piece's start time to its words.
4. The language is the one that most of the words are in.

For hours of sound, use the batch job API instead.

```js
// Where to cut 16 kHz sound (Float32Array) that starts at `from` samples
function quietest(x, from, rate = 16000) {
  if (x.length - from <= 28 * rate) return x.length;
  let best = Infinity, at = 0;
  for (let i = from + 20 * rate; i < from + 28 * rate; i += rate / 20) {
    let sum = 0;
    for (let k = i; k < i + rate / 10; k++) sum += x[k] ** 2;
    if (sum < best) { best = sum; at = i + rate / 20; }
  }
  return at;
}
```

## Repair the times

- A word can come back without a time. Put it right after the word before it.
- Never let a word start before the last one ended, and give each at least 0.05 s.
- Keep times inside the piece they came from.

## Who speaks when

Speaker separation is in the batch job (`with_diarization: true`), not in the quick request. It returns turns with a speaker and times. Match words to turns by their middle, not their start.

## When someone corrects a word

Keep the time and change the text. If the number of words changed, share the old line's time out by the length of each word.

## Gotchas

- Names are the most common mistake. Pass them as `keyterms`, and still let people fix them.
- Music with singing comes back as speech. Ask before you caption it.
- No words found is an answer. Say "nobody speaks in this video" instead of failing.
- Accuracy on clean studio speech tells you little about a street interview. Test on real recordings.
