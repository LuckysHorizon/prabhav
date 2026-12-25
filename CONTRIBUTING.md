# Contributing to Prabhav

Thank you for helping. You don't need to write code: a native speaker who corrects one line helps as much as a new feature.

## Where help matters most

- **Languages.** Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia were tested with speech tools and by native speakers, but more eyes always help. The words to check are in [lib/consent.ts](lib/consent.ts) (what someone reads to lend their voice) and [lib/clock.ts](lib/clock.ts) (how times are said).
- **Regional speech.** [lib/places.ts](lib/places.ts) holds the everyday and local form of each word. Telugu, Hindi and Tamil have regions so far.
- **Short templates.** Built-in ones are in [lib/templates.ts](lib/templates.ts): a name, a description, and what each part should do.

Open an issue with the correction, where you or the source are from, and a link if there is one.

## Changing code

1. Follow [Run it locally](README.md#run-it-locally).
2. Keep a pull request to one change, and say how you checked it.
3. Run `pnpm typecheck` and `pnpm test`. Neither calls Sarvam or costs anything.
4. For anything on screen, check it with a keyboard, at 375 pixels wide, and with reduced motion.

## Rules we don't bend

- **Nobody's voice is copied without permission** they record themselves. Tests use Sarvam's own voices.
- **Exported videos always say "AI voice".**
- **A person's video stays on their device.** Only its sound, its words, and for a Short a few small stills, may be sent.
- **Every paid request goes through [lib/gate.ts](lib/gate.ts)**, so the spending limits hold.
- **No keys in code, issues or screenshots.**

## What you can add

Only add work you made, or work whose licence allows it here. MIT, BSD, Apache 2.0 and the SIL Open Font License are fine. Say where it came from in the pull request. Please don't add GPL or AGPL code, non-commercial models, or templates, music and clips copied from other apps.

By contributing, you agree that your work is shared under the [Apache License 2.0](LICENSE).
