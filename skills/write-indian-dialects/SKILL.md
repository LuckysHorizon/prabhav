---
name: write-indian-dialects
description: >-
  Writes regional speech instead of textbook language: Telangana, Rayalaseema and other regional forms of Telugu, Hindi, Tamil and more, using matched pairs of everyday and local words. Use this when a character, reel or advert should sound like it comes from a particular place, when someone names a town or region, or when dialect output sounds fake or mixed.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Writing
---

# Write Indian dialects

A dialect lives in its verb endings and small words, not in a few famous nouns.

## Steps

1. Find the place. If the person names a town, map it to its region. If they don't, ask or keep to everyday speech.
2. Load the pairs for that region from [references/pairs.md](references/pairs.md). Read only that region's part.
3. Put 10 to 25 pairs in the prompt as "everyday → local". Matched pairs work better than sample paragraphs.
4. Add one sentence on how that place sounds, such as "direct and warm, with clipped endings".
5. Write, then check in a second pass: is every verb local? Is any other region mixed in?

## Rules

- Convert verbs, question words and pointers first. Those are said in every line.
- The pairs show how things sound. They aren't things to mention. Never add a person or an object because its word is in the list.
- One region for one character. People do shift towards standard speech with officials or on the phone, and that can be a good detail.
- Tell your editing step that the local forms are correct, or it will "fix" them.
- Don't use a dialect to make someone look foolish.
- Have a person from there read it. A list can't teach humour, caste markers or what is rude.

## Sources

The method follows research on writing dialects with language models: matched pairs in the prompt (arXiv 2512.14179), and rules, words and a final check together (arXiv 2511.21761).

## Example

Everyday Telugu: "నువ్వు ఎక్కడికి వెళ్తున్నావు? వాడు వచ్చాడు." In Telangana: "నువ్వు యాడికి పోతున్నవ్? వాడు వచ్చిండు." The question word, the verb and the ending all moved. Changing only one of them sounds like an actor from somewhere else.

## Before you hand it over

- [ ] Every verb and question word is local, not only the nouns.
- [ ] One region only. Look for endings from its neighbours.
- [ ] You said which town or region it is, and that someone from there should read it.
