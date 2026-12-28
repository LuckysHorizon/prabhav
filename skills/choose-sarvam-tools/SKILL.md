---
name: choose-sarvam-tools
description: >-
  Picks the right Sarvam AI product for a job in Indian languages and says how to call it safely: speech to text, dictation, translation, transliteration, text to speech, voice cloning, dubbing, document reading, chat models, scoring, voice agents and managed agents. Use this first when a task involves Sarvam, SARVAM_API_KEY, or building anything that listens, speaks, reads or writes in Hindi, Telugu, Tamil or another Indian language, and it isn't clear which API fits.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Start here
---

# Choose the right Sarvam tool

Start from what the person has and what they want. Most jobs need one tool, and few need more than three.

| They have | They want | Use | Then read |
|---|---|---|---|
| Speech | The words, with the time of each | Saaras, `POST /speech-to-text` | `time-spoken-words` |
| Speech | Clean text, without "um" and false starts | Dictate, `POST /v2/dictate` | `dictate-clean-text` |
| Text | A plain, clear voice | Bulbul, `POST /text-to-speech` | Sarvam's `text-to-speech` skill |
| Text | A voice that acts | Sarvam's latest TTS model, same endpoint | `direct-emotion` |
| Text and a permitted recording | That person's voice | `POST /voices/clone` | `clone-voice-with-consent` |
| Text | Another language, as writing | `POST /translate` | `translate-captions` |
| Text | Another language, spoken over a video | A chat model with a length limit, then speech | `revoice-video` |
| Native script | English letters, or the reverse | `POST /transliterate` | `translate-captions` |
| A photo or PDF | Its text | Document AI | `scan-script-pages` |
| Several drafts | The best one | Prism, `POST /v2/systemone` | `rank-with-prism` |
| A whole video, no control needed | A dubbed video | Dubbing | Sarvam's `dubbing` skill |
| A live conversation | Someone to talk to | Voice Agents | `rehearse-with-voice-agent` |
| A job with many steps and tools | An agent | Managed Agents | `managed-agent-tools` |

## Calling the API

- Address: `https://api.sarvam.ai`. Most paths have no version in them. Copy each path from the docs, because a few start with `/v1` or `/v2`.
- Key: send it in the `api-subscription-key` header, from a server. Never put it in a web page, a skill, a log or a commit.
- Odia is `od-IN` for speech, and other services may want another code. Check before you send it.
- Get structured answers from chat models with a JSON schema, then check the reply yourself. A schema fixes the shape, not the sense.

## When a call fails

| Status | It means | Do |
|---|---|---|
| 400, 422 | The request is wrong | Read the message and fix it. Trying again won't help |
| 401, 403 | The key is wrong or missing | Stop and tell the person who owns the key |
| 402 | No credits left | Stop. Never loop on this |
| 429, 5xx | Busy | Wait as long as `retry-after` says, or 0.6 s, then 1.2 s. Two more tries at most |

Show people a plain sentence, never the API's own message.

## Gotchas

- An unknown `speaker` returns 400 with the full list of live voices. That is the quickest way to get the list.
- A voice can be on that list and still be refused when used. Make one short recording before you offer it to anyone.
- Speech to text takes 30 seconds at a time. Cut longer sound where it is quietest, not at a fixed second.
- Models change. Read names, limits and prices from https://docs.sarvam.ai/llms.txt instead of from memory.

## Sarvam's own skills

For complete SDK code, use the official skills at https://github.com/sarvamai/skills. The skills in this library are about using those tools well together.

## Answer with

The tool, one reason, and the first request to send. If two tools fit, say which you would start with and what would make you switch. Then load the skill in the last column before you write code.
