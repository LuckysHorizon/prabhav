---
name: dictate-clean-text
description: >-
  Turns the way people talk into clean, finished text with Sarvam Dictate: no ums, no false starts, and only the corrected version. Use this for voice notes, spoken scripts, spoken commands, form filling by voice and hands-free writing in Indian languages, or when a transcript needs to read like writing.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Video and sound
---

# Dictate clean text

Speech to text gives you what was said. Dictate gives you what was meant.

> "Meet at five, no, sorry, six at the, um, temple" becomes "Meet at six at the temple."

| You need | Use |
|---|---|
| Captions, evidence, quotes, word times | `time-spoken-words` |
| A message, a script, a search, a request to an agent | Dictate |

## Request

`POST /v2/dictate`, as a form: `file` (WAV), `mode` (`codemix` keeps English words as they are), `style` (JSON) and `vocabulary` (JSON).

```js
form.set("style", JSON.stringify({ preset: "clean", rules: "Keep the speaker's language and their way of talking. Put each sentence on its own line." }));
form.set("vocabulary", JSON.stringify([{ word: "Prabhav" }, { word: "Mysuru" }]));
```

The reply has `text`, the clean version, and `transcript`, what was really said.

## Rules

- Show the clean text and offer the original. People must be able to take back what a machine tidied away.
- Put it in a box they can edit, before anything is sent or saved.
- Use `rules` for form, such as one sentence on each line. Don't use it to change what they mean.
- If the reply says it is `degraded`, or the call fails, use plain speech to text. Their words still matter more than the polish.
- Cut sound longer than 30 seconds where it is quietest.

## Recording in a browser

- Ask for the microphone only after a tap, and say what it's for.
- Show that it is listening. Stop by itself after about 1.5 seconds of silence, or let them tap.
- Turn on echo cancellation, or your own voice comes back as input.

## Check it

Compare the two texts before you use the clean one. Every name, number, date and "not" in what was said should still be there, unless the person corrected it themselves. If one is gone, show the original.
