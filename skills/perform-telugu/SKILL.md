---
name: perform-telugu
description: >-
  Gets natural, emotional Telugu speech and dialogue from Sarvam's models: native voices, spoken instead of bookish wording, regional verb endings, English words in Telugu script and what makes Telugu lines sound weak. Use this for Telugu voice-overs, dubbing, film lines, reels or audiobooks, or when Telugu output sounds flat, formal, translated or has a Hindi or Tamil accent.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Performing a voice
---

# Perform Telugu

Weak Telugu usually has one of four causes. Check them in this order.

1. **The voice isn't Telugu.** `aravind_ta_…` is a Tamil voice and `simran_hi_…` a Hindi one. Start with `pooja_te_conversation` or `kavitha_te_narration` for a woman, and `tarun_te_narration` for a man.
2. **The words are bookish.** Speech needs spoken forms.
3. **One feeling covers the whole line.** Add a turn. See `direct-emotion`.
4. **The feeling is played the wrong way.** Sadness needs a `[SIGH]` before its first words. A cold threat needs a low, slow, untagged voice, not `<angry>`. A whisper needs a request for each sentence.

Fix them in this order too. A better tag can't rescue bookish words, and better words can't hide a foreign accent.

## Spoken, not written

| Bookish | Spoken |
|---|---|
| నేను వెళ్ళుచున్నాను | నేను వెళ్తున్నా |
| ఏమి చేయుచున్నావు | ఏం చేస్తున్నావ్ |
| మీకు ధన్యవాదములు | థాంక్స్ అండి |
| నిర్మించుచున్నాను, for an app | బిల్డ్ చేస్తున్నా or తయారు చేస్తున్నా |

- Drop నేను and నువ్వు when the verb already shows who it is. Telugu verbs carry it.
- Choose నువ్వు or మీరు once and keep it. Changing it by accident changes the relationship. Changing it on purpose is a strong turn.
- Keep the English words people really use, spelled in Telugu letters: టైమ్, ఫోన్, ఛాన్స్. Latin letters inside a Telugu line can break the voice's rhythm.
- కట్టు means to build a house. Never use it for an app, a video or a project.
- "I do" is చేస్తా for everyone, but the third person changes: వచ్చాడు for him, వచ్చింది for her. Tell the writing model who is spoken about.

## Regions

Telangana, Rayalaseema and the coast end their verbs differently: వచ్చాడు is వచ్చిండు in Telangana and వచ్చినాడు in Rayalaseema. Use one region through a scene. See `write-indian-dialects`.

## Lines that work

Warm, then hurt. Two short sentences, spoken verbs, and the hardest word near the end:

```text
<happy>వచ్చావా! నీ కోసం ఎంతసేపు ఎదురుచూశానో!</happy>

<angry>కానీ నాతో ఎందుకు అబద్ధం చెప్పావు?
```

A cold threat, with `pitch` -0.25. Only the second half hardens:

```text
నువ్వు మందితో వచ్చావ్.

<angry>నేను నీ టైమ్‌తో వచ్చా.
```

Grief held in, then breaking:

```text
<sad>[SIGH] ఎవరూ... ఫోన్ ఎత్తలేదు.</sad>

<angry>నీ కోసం రాత్రంతా ఎదురుచూశా!
```

## Mend a weak line

1. Read it aloud. Would you say it to your brother? If not, rewrite the verbs first.
2. Cut it to two short sentences. Move the word that hurts to the end.
3. Mark one turn, and give each side a feeling.
4. Perform it in a Telugu voice, with the script in `direct-emotion`.
5. Compare what it said with your text. Speech to text may write టైమ్ as "time" and still be right.

## Check it

- [ ] The voice ID has `_te_` in it.
- [ ] No -చున్నాను, -చుండెను or -వలెను endings, unless the scene is a myth or a speech.
- [ ] నువ్వు or మీరు all the way through, and one region.
- [ ] Every English word is in Telugu letters.
- [ ] Someone who speaks Telugu at home has listened. Speech to text tells you whether the words are right. It can't tell you whether they sound like a person.
