---
name: clone-voice-with-consent
description: >-
  Copies a person's voice with Sarvam voice cloning only after they have clearly agreed, with a spoken permission, a check that it's the same speaker, labels and deletion. Use this whenever someone wants to clone, copy or lend a voice, dub a video in the speaker's own voice, or build own-voice features, and before any code that calls /voices/clone or /voices/create.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Performing a voice
---

# Clone a voice with consent

A voice belongs to a person. If you can't show that they agreed, don't make the copy.

## Refuse

- Voices from films, songs, news or social media.
- Public figures, and people who have died, without written permission from those who hold the right.
- "It's my friend, they won't mind." Ask the friend to record the permission.
- Children, unless a parent agrees and there is a clear need.

## Get permission in the recording itself

1. Show a sentence that says what is agreed and what it's for: "This is my own voice. I agree to an AI copy of my voice being made for my videos."
2. Add three random words, chosen now. They show that the recording was made today and wasn't cut from something else.
3. Record 10 to 15 seconds, in a language they speak well.
4. Send it to speech to text. All three words and most of the sentence must be there. Allow small mishearings.
5. Tie the permission to one use, and give it an end time. A permission for one scene isn't a permission for everything.

## If the voice comes from a video

Join the permission and a piece of the video into one sound, and ask Sarvam's speaker separation how many people speak. Go on only if it hears one. If it isn't sure, don't copy.

## Make the voice

- To use it once, send the clip as `ref_audio` with each request. Then no copy is stored.
- Save it with `/voices/create` only if they want to use it again, and give them a way to delete it.
- The copy takes its mood from the clip and not from tags. For an angry line, record an angry clip.
- Send only the words. A copy may read emotion tags aloud.
- Take the clip from one person, in a quiet room, without music. The copy keeps the room as well as the voice.
- Compare what it said with your text. Copied voices wander off the script more often than stock ones.

## Afterwards

Say "AI copy of your voice" wherever it plays. Delete clips you no longer need. Don't write recordings or permissions into logs.

Full endpoints are in Sarvam's `voice-cloning` skill: https://github.com/sarvamai/skills

## What to say

| Moment | Words |
|---|---|
| Before recording | "This makes an AI copy of your voice for this video only. Say the sentence on the screen if you agree." |
| Words missing | "I didn't hear all three words. Please say it once more." |
| Two voices heard | "I can hear more than one person, so I can't be sure whose permission this is." |
| Someone else's clip | "I can't copy a voice from a clip. They can record the permission themselves, or you can pick an AI voice." |

If any check fails or can't run, don't make the copy. Offer a stock voice, so the person still gets their result.
