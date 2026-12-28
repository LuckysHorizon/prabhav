---
name: describe-video-aloud
description: >-
  Writes and places audio descriptions so blind and low-vision people can follow a video: what to say, when to say it, how long it can be, and when to pause the picture. Use this to add spoken descriptions, a described version, a descriptive transcript or alt text to video, or when descriptions talk over speech, guess, or repeat what is already heard.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Access
---

# Describe a video aloud

## Where a description can go

1. Get the spoken words with their times. A pause of 1.6 s or more, with a little air on both sides, can hold one.
2. Long pauses can hold several. Give each about 10 seconds of video, and speak for 6 at most.
3. If people talk all the time, let the picture stand still at the end of a sentence while the description is said. Ask the person first, because it makes the video longer.

## What to say

- What the ear can't get: who is there, what they do, where they are, a change of place, words on the screen, a face that disagrees with the voice.
- The first line sets the scene: the place and the person.
- Present tense, whole spoken sentences. Never "we see" or "the image shows".
- What is there, not what it means. "She wipes her eyes" is better than "she is sad".
- Nothing before it happens. Don't spoil a reveal.
- Nothing twice, and nothing that is said aloud anyway. Silence is better than filler.

| Weak | Better | Why |
|---|---|---|
| We see a sad woman. | She wipes her eyes with her sleeve. | Says what is there |
| A man is standing in a shop. | A man in a blue shirt lifts a pan off the fire. | The action, and who it is later |
| A price board is shown. | A board reads: dosa, forty rupees. | The part a listener needs |

## What never to say

- Who someone is, unless the person told you.
- A guess at religion, caste, health, wealth or exact age.
- The words on a sign that you can't read completely. Say that there is a sign.
- The name of a script you only think you recognise. Indian scripts look alike when small.

## Check each line

Ask a model a second time, with the pictures and only that line: "Can this be seen here?" Mark the lines it can't confirm, and ask the person to look at them.

## Make it fit

Speak up to 1.1 times faster if the picture can wait, or 1.3 if it can't. If it's still too long, shorten the words.

## Give more than a video

- A `.vtt` file of descriptions, for players that read them out.
- A plain text of everything said and shown, in order. It works with a braille display.

Never call the result "fully accessible". Ask someone who can't see to try it.

## Before you hand it over

- [ ] No description runs over speech.
- [ ] Listening without looking, you can follow the story.
- [ ] Every name was given by the person or said in the video.
- [ ] You listed the lines that could not be confirmed.
