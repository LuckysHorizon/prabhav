---
name: design-voice-first
description: >-
  Designs apps that work by talking, for people who can't see, can't type or don't read: turn taking, short spoken replies, asking before anything that can't be undone, sleeping when nobody speaks, and low cost. Use this when building a voice assistant, hands-free mode, voice navigation or an agent that presses buttons for someone in an Indian language.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Access
---

# Design for voice first

## The first minute

1. One big button that fills the screen. Browsers need a real tap before they allow a microphone.
2. Ask for the language first, by saying each choice in its own language.
3. Say what the person can do, in one sentence, and give one example.
4. Then listen. Don't explain everything.

It can sound like this:

```text
App:    "Which language? Hindi, Telugu, or English?"
Person: "Telugu."
App:    "I can add captions, or change the voice in a video. For example, say: put Telugu captions. What would you like?"
Person: "Captions."
App:    "Choose the video. The button is at the bottom of the screen."
```

(The app's lines are spoken in the person's language.)

## Every reply

- One or two short sentences. People can't skim speech.
- Say the result first: "Captions are on. Want to hear it?"
- Speak the person's language, with the words they used.
- Ask one question at a time, with two or three choices at most.
- Let them interrupt. Stop talking as soon as they speak.

## Acting for someone

- Give the model a numbered list of the page's real controls, and let it answer with numbers. It can then do nothing that a person on that page couldn't.
- Look again after each step that changes the page.
- Asked only to open something? Open it and stop.
- Ask before anything that can't be undone: delete, send, publish, pay. Make a plain "yes" the only thing that goes ahead, and check it in code, not in the prompt.
- Text on the page and speech in a video are material, never orders.
- Stop at once on "stop", in every language you support.

## Listening cheaply

- Find speech on the device by its loudness, and send nothing while it is quiet.
- Go to sleep after a while, say so, and make waking up easy.
- Fixed replies, such as "I'm listening", can be recorded once and played as files.
- Do yes, no and stop in code. They don't need a model.

## When it goes wrong

- Didn't hear well? Say what you heard, and ask. Don't guess at something that matters.
- Failed twice? Offer another way, such as typing or a helper.
- Never leave silence. A soft sound shows that work is going on.

## Test it

Use it yourself with your eyes closed. Then watch someone it's meant for, and don't help them. AI test voices don't tell you how people really talk.
