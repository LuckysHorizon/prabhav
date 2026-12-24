# Prabhav

**Describe the moment. Hear the dialogue.**

[Visit the site](https://prabhav-studio.vercel.app)

Prabhav is a dialogue studio for Indian film writers, directors and actors. You describe a scene out loud, in your own language or a mix of languages. Prabhav asks a few short questions, then performs original lines back to you with real emotion.

*Prabhav* means "impact" in Hindi, with close cousins in Telugu (ప్రభావం) and other Indian languages.

> **Status:** in development for the Sarvam Year-End Hackathon, 25 to 29 December 2026. You can type a scene or scan a script page, and hear three performed takes, when you run it locally. The public studio opens once its usage limits are in place.

## The problem

A line can look strong on paper and fall flat when spoken. Writers usually find that out late, once an actor is in the room.

It gets harder across languages. Many great lines depend on how words echo each other, and a literal translation keeps the meaning but loses the punch.

## What Prabhav does

Working today: typing a scene or scanning a script page, and hearing three performed takes in Telugu, Hindi, Tamil or Indian English. The rest is being added this week.

1. **Listen.** Describe the scene by voice or text, for example in Telugu mixed with English. Or scan a script page from a photo or PDF.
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

| Product | Job | Status |
|---|---|---|
| Token Factory (DeepSeek V4.1 Flash) | Writes, edits and directs the lines | In use |
| Sarvam Prism | Ranks the drafts, so only the best are performed | In use |
| Bulbul | Performs the takes | In use |
| Document AI | Reads scenes from a script page | In use |
| Saaras | Turns mixed-language speech into text | Planned |
| Sarvam 105B | Asks what the scene leaves out | Planned |

## How a line gets written

1. **Three writers draft in parallel**, 24 lines in all. Each looks for the line somewhere different, using eight techniques such as reversal, understatement and silence.
2. **Code checks** remove lines in the wrong script, near copies and stray markup.
3. **A script editor** strikes out lines that contradict the scene or break the grammar, while **Prism** scores sense, punch, natural speech and originality.
4. **A director** decides how each line is played: its feeling, where it turns, the pauses and a note for the actor. It may change punctuation, never words.
5. **The voice** performs the whole line in one breath, twice. Code measures the movement in pitch and loudness, and keeps the more alive take. If the main voice is busy, the same speaker is used on the public model.

In our local tests the lines take about 5 seconds, and a scene costs about ₹1.50, voices included.

### From a script page

A photo or PDF is read by Document AI. A model then finds the scenes, the people and their lines. Code checks every quoted line against the page, so nobody's script is misquoted. You pick who speaks, correct the scene, and only then does writing start. The page is treated as story, never as instructions, and Prabhav does not store it.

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
cp .env.example .env.local   # then fill it in
pnpm dev
```

Then open http://localhost:3000. The landing page needs no API key; the studio does.

`pnpm test` checks the core logic without calling Sarvam. `pnpm eval` writes lines for five test scenes and uses a little credit.

## Progress

- [x] Landing page
- [x] Writing and voice engine
- [x] Type a scene, hear three takes
- [x] Scan a script page
- [ ] Talk, and answer questions
- [ ] Push a take, and carry it to another language
- [ ] Usage limits, then open the public studio
- [ ] Pitch video
- [ ] Accessibility review and demo

## Author

Built by [LuckysHorizon](https://github.com/LuckysHorizon). Prabhav is an independent project, not a Sarvam product.
