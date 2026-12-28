---
name: make-a-short
description: >-
  Plans and writes a vertical Short, reel or status video from someone's clips: hook, structure, words per second, shot lengths, narration, on-screen words and captions in Indian languages. Use this to turn raw clips into a reel, to write a voice-over for footage, to advertise a small shop, or when a Short is slow, generic or doesn't match its pictures.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Video and sound
---

# Make a Short

## 1. Look before you write

Take a few stills from each clip and look at them. Write only about what is there and what the person told you. Never invent a price, an award or a story.

## 2. Pick a shape

| Shape | Parts |
|---|---|
| Hook and twist | Hook 3 s, build 5, trouble 5, twist 4, last line 4 |
| Three things | Promise 3 s, first 5, second 5, best one last 5, close 3 |
| Local business | Hook 3 s, the maker 5, the taste 5, come by 4 |
| Before and after | Before 4 s, the work 6, after 5, what stays 4 |
| Film pitch | The world 4 s, the person 4, the trouble 5, the choice 5, the question 4 |

Aim for 17 to 25 seconds in all, and never more than 45.

## 3. Write the voice

- The first line starts in the middle of something. No greeting, no "in this video".
- One short sentence for each part, sized to its seconds. Read it aloud with a watch.
- Say what the picture can't. If we see dosa on a pan, don't say "this is dosa".
- Senses and actions, not adjectives.
- The strongest word comes last. No moral, and no "like and subscribe".

Write it in this form, so the voice, the cut and the captions all come from one plan:

```json
{ "language": "hi-IN", "shape": "Local business", "parts": [
  { "seconds": 3, "say": "सुबह चार बजे, यहाँ आग जलती है.", "emotion": "warm", "shot": "the stove being lit", "screen": "" }
] }
```

For Hindi count about 2 words a second, and for Telugu or Tamil about 1.5. If a part has more, cut words, not speed.

## 4. Cut the pictures

- A new shot every 1.5 to 3 seconds. Faster in the trouble, slower in the reveal.
- Pick the shot whose action fits the words, and start it just before the action.
- Don't show the same moment twice.

## 5. Perform it as one telling

Send the whole narration in one request with a feeling for each part, so it sounds like one person telling one story. See `direct-emotion`.

## 6. Words on the screen

Captions follow the voice. Extra words on the screen are for the hook and for names, up to 6 words. Keep them away from the edges, where apps put buttons.

## Check it

Watch it once without sound: does it still make sense? Then listen without looking: does it still pull you in?
