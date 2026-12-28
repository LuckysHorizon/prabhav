---
name: write-film-dialogue
description: >-
  Writes punchy, performable dialogue for Indian films, series and reels in Telugu, Hindi, Tamil and other Indian languages: what to ask first, line techniques, drafts, a native edit and ranking. Use this for mass dialogues, punch lines, confrontations, love scenes, pitch lines or character voices, or when generated dialogue sounds generic, translated or full of cliches.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Writing
---

# Write film dialogue

One good line comes from a precise scene. Find the scene first.

## 1. Ask at most two questions

Only ask what changes the line:
- What happened just before this?
- Who are they to each other?
- What should the audience feel when it lands?

If the person already told you, don't ask.

## 2. Find the turn

Write one sentence: "The room believes X. This line makes it Y." A line without a turn is information.

## 3. Draft widely

Write 12 or more lines, each using one technique:

| Technique | It works by | Example |
|---|---|---|
| Reversal | Turning the other person's strength around | "You came with men. I came with your time." |
| Quiet threat | Saying less than is meant | "Eat first. You'll need the strength." |
| Image | One object that carries the feeling | "Her number is still saved. I can't delete it." |
| Echo | Using the other person's words against them | "You said nobody would come. Nobody has. Only me." |
| Count | Numbers that build | "One lie I forgave. The second I remembered." |

## 4. Rules for a line

- Up to 24 words. Most great ones have fewer than 14.
- Think in the target language. A translated line can be heard at once.
- One idea. Cut the explanation after the punch.
- End on the word that hurts.
- It should only fit this scene. If any hero could say it, throw it away.
- Keep facts straight: who is older, who is speaking, what just happened.
- Never bring in a dead father nobody mentioned. Models love to.

## 5. Edit as a native speaker

In a separate request, ask a model to read only the original lines, not their English meanings, and to list the ones that contradict the scene, use a wrong word or don't make sense. Drop those before you rank.

## 6. Rank

Score what is left for sense, punch, naturalness and freshness, with sense counting most. See `rank-with-prism`. Then drop near copies, and offer three lines that differ in technique. Three clear choices beat ten.

## 7. Perform it

Give each line its beats, and let people hear it. A line that reads well can die aloud. See `direct-emotion`.

Hand over each line with its beats, so it can be performed at once:

```json
{ "text": "నువ్వు మందితో వచ్చావ్. నేను నీ టైమ్‌తో వచ్చా.", "meaning": "You came with men. I came with your time.", "why": "Reversal",
  "beats": [{ "text": "నువ్వు మందితో వచ్చావ్.", "emotion": "cold" }, { "text": "నేను నీ టైమ్‌తో వచ్చా.", "emotion": "cold" }] }
```

## Write for the voice too

- Quiet threats work best when the words stay polite. Let the voice go lower, not louder.
- Grief is short and broken. "I called. I called all night." acts better than one long sentence.
- Keep a whisper to one sentence, and a shout to a few words.

## If they say "not yet"

Change one thing at a time: colder, shorter, more local, another image. Keep what they liked, word for word.
