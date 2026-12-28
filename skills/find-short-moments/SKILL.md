---
name: find-short-moments
description: >-
  Finds the parts of a long talk, podcast, interview or stream that work on their own as Shorts, using only the transcript, and cuts them at whole sentences. Use this to repurpose long videos, make clips or highlights, or when automatic clips start mid-sentence, need context or end before the point.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Video and sound
---

# Find Short moments

## Steps

1. Get the words with times, and join them into numbered sentences.
2. Ask a chat model for up to 8 parts, each as **first and last sentence numbers**, a title and a reason. Numbers can't be misquoted, and a cut always lands between sentences.
3. Fit each part to 15 to 60 seconds in code. Too long: drop sentences from the end. Too short: add the next ones, then the ones before.
4. Score the parts together. See `rank-with-prism`.
5. Keep the best five that share no sentence.

The answer to step 2 looks like this. Throw away any part whose numbers don't exist or run backwards.

```json
{ "parts": [{ "first": 12, "last": 19, "title": "Why the first shop failed", "why": "Opens with a claim and ends on the answer" }] }
```

## What makes a part good

- It opens with a question, a claim, a problem, a surprise or the start of a story.
- A stranger understands it. "He told me that" with nobody named fails.
- It ends when the thought is finished. The answer or the punchline is inside.

Skip greetings, thanks, sponsors and "as I said".

## Questions to score

1. Would a stranger understand this without the rest?
2. Does the first sentence make someone want to stay?
3. Does it end with a finished thought?
4. Is something here worth sharing?

The first two count a little more than the others.

## Titles

Two to six words, in the language that is spoken, using only what is said. Compare every number in the title with the transcript, and drop the title if one is new. Remember that Indian digits, such as ५ and ౫, are numbers too.

## Tell the person

- This reads the words only. It can't see a great silent moment.
- Fewer good parts are better than weak ones. If only one works, give one.
- For long videos, listen in stretches and choose across all of them, or everything comes from the start.
