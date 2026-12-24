# Prabhav

**Describe the moment. Hear the dialogue.**

[See the landing page](https://prabhav-studio.vercel.app)

Prabhav is a dialogue studio for Indian film writers, directors and actors. You describe a scene out loud, in your own language or a mix of languages. Prabhav asks a few short questions, then performs original lines back to you with real emotion.

*Prabhav* means "impact" in Hindi, with close cousins in Telugu (ప్రభావం) and other Indian languages.

> **Status:** in development for the Sarvam Year-End Hackathon, 25 to 29 December 2026. The landing page is ready. The studio is being built this week.

## The problem

A line can look strong on paper and fall flat when spoken. Writers usually find that out late, once an actor is in the room.

It gets harder across languages. Many great lines depend on how words echo each other, and a literal translation keeps the meaning but loses the punch.

## What Prabhav will do

1. **Listen.** Describe the scene by voice or text, for example in Telugu mixed with English.
2. **Ask.** Prabhav asks up to three questions, only about what is missing. You can skip them.
3. **Perform.** You hear three original takes, each with a different attitude.
4. **Push.** Ask for "more intense", "shorter" or "more local" and get a new take.
5. **Carry.** Hear the line in another language, rewritten so it keeps its punch.
6. **Pitch.** Add your own images and export a captioned video.

### An example

> **Writer:** ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Punchy dialogue కావాలి.
>
> *An action scene. One hero, twenty villains. I need a punchy dialogue.*

| Language | Line | The echo |
|---|---|---|
| Telugu | భయపడటం నాకు రాదు... భయపెట్టడం నీకు చేతకాదు! | bhayapadatam, bhayapettadam |
| Hindi | डरना मुझे आता नहीं... डराना तुझे आता नहीं! | darna, daraana |

*I don't know how to fear. You don't know how to cause it.*

This sample was written by hand to show the goal. It is not output from the app.

## Who it is for

- Film and short-film writers, directors and actors
- Ad writers, audio storytellers and video creators
- Creators who cannot speak, or prefer not to: every step will also work by typing and tapping

## Built with Sarvam

| Product | Planned job |
|---|---|
| Saaras | Turns mixed-language speech into text |
| Sarvam 105B | Asks the questions and writes the dialogue |
| Sarvam Prism | Ranks the drafts, so only the best are performed |
| Bulbul | Speaks the questions and performs the takes |

## Accessibility

The target is WCAG 2.2 AA: full keyboard use, screen reader support, correct language on every line, text for all audio, no sound without a tap, and reduced motion.

On the page, the lettering follows the delivery. A whisper is thin and narrow, and a shout is wide and heavy. The delivery is always written in words too.

## Tech

Next.js, React and TypeScript, hosted on Vercel. Type is set in [Anek](https://github.com/EkType/Anek), an open-source family that covers Latin, Telugu, Tamil and Devanagari.

## Run it locally

You need Node.js 22 or later and pnpm.

```bash
git clone https://github.com/LuckysHorizon/prabhav.git
cd prabhav
pnpm install
pnpm dev
```

Then open http://localhost:3000. The landing page needs no API key.

## Progress

- [x] Landing page
- [ ] Writing and voice test
- [ ] Talk, questions and three takes
- [ ] Push a take, and carry it to another language
- [ ] Pitch video
- [ ] Accessibility review and demo

## Author

Built by [LuckysHorizon](https://github.com/LuckysHorizon). Prabhav is an independent project, not a Sarvam product.
