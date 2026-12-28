---
name: rank-with-prism
description: >-
  Chooses the best of many drafts, clips or answers with Sarvam Prism, using named criteria and levels instead of asking a chat model for its opinion. Use this to rank dialogue lines, titles, hooks, translations or video moments, to pick one of several generations, or to build an automatic quality check in Indian languages.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Writing
---

# Rank with Prism

Prism scores fixed questions about things you give it. It writes no text, so it is fast, cheap and easy to read in code.

## Ask in one request

Send all drafts and all questions together, so every draft is judged beside the others.

```js
const criteria = {
  sense: { weight: 1.4, ask: "Does this line make sense, and would this person say it in this scene?", levels: ["Confusing", "Understandable but generic", "Clear and fits", "Could only belong here"] },
  punch: { weight: 1.2, ask: "How hard does it hit when said aloud?", levels: ["Flat", "Mild", "Strong", "People would react out loud"] },
};
const questions = Object.fromEntries(lines.flatMap((_, i) => Object.entries(criteria).map(([name, c]) =>
  [`${i}_${name}`, { type: "score", instructions: `Consider only line ${i}. ${c.ask}`, criteria: c.levels }])));
const body = { model: "sarvam-prism", state: { scene, lines: { ...lines } }, questions };
// POST https://api.sarvam.ai/v2/systemone
const total = (i) => Object.entries(criteria).reduce((sum, [name, c]) => sum + answers[`${i}_${name}`].score / (c.levels.length - 1) * c.weight, 0);
```

## Write good levels

- Two to four levels, lowest first, each something you could point at. "Good" and "very good" can't be told apart.
- One thing for each question. "Clear and funny" is two questions.
- Divide each score by its highest level before you add weights, or longer scales count more.
- Say "Consider only line 3" in every question, or the drafts blur together.

## Use it honestly

- Use the order, not the numbers. Prism is less sure in Indian languages, and the gaps between scores mean little.
- Remove broken drafts in code first: wrong script, markup, too long. Don't pay to score them.
- Remove near copies after ranking. Compare sets of three letters and drop anything too alike.
- If scoring fails, show the drafts in their first order. Ranking helps, but it shouldn't stop the work.
- Check the ranking against people who speak the language, on 20 examples or so, before you trust it.

The full API, with yes-or-no and pick-one questions, is in Sarvam's `prism` skill: https://github.com/sarvamai/skills

## Before you hand it over

- [ ] Every draft was in the same request.
- [ ] You showed the order and one reason for the winner, not a score out of ten.
- [ ] You read the top three yourself. If the best one makes no sense, the questions are wrong.
