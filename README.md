<div align="center">

<h1><picture><source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png"><img src="docs/logo-light.png" alt="Prabhav" width="330"></picture></h1>

**The creator studio that speaks your language.**

**Live site:** <https://prabhav-studio.vercel.app>

**Film:** <https://prabhav-studio.vercel.app/film>

Edit videos, make Shorts, write film dialogue and give a video a new voice, in 11 languages and even in your own voice. Built on Sarvam's APIs.

![Sarvam's latest TTS model](https://img.shields.io/badge/Sarvam-latest%20TTS%20model-FF7A1A) ![Bulbul](https://img.shields.io/badge/Sarvam-Bulbul-FF7A1A) ![Saaras](https://img.shields.io/badge/Sarvam-Saaras-FF7A1A) ![Sarvam 105B](https://img.shields.io/badge/Sarvam-105B-FF7A1A)

![Next.js 16](https://img.shields.io/badge/Next.js-16-1E2033) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3333CC) [![Licence: Apache 2.0](https://img.shields.io/badge/Licence-Apache%202.0-5A5D73)](LICENSE)

[Try it](#try-it-in-three-minutes) | [Sarvam APIs](#sarvam-apis-we-call) | [How it works](#how-it-works) | [Run it](#run-it-locally) | [Contribute](CONTRIBUTING.md)

<a href="https://prabhav-studio.vercel.app/film"><img src="docs/film.jpg" alt="Play the 20-second Prabhav launch film: the words Every story deserves a voice over a sunset valley, with a microphone and a sound wave" width="97%"></a>

**[Watch Prabhav in 20 seconds](https://prabhav-studio.vercel.app/film)**, voiced by Sarvam's latest TTS model. The editor scene is a real run, sped up.

<img src="docs/home-desktop.png" alt="Prabhav's home page on a computer: the Prabhav logo and headline over a sunset valley, a film line you can hear whispered, cold or shouted, and a row of the Sarvam tools it's made with" width="72%"> <img src="docs/home-mobile.png" alt="The same page on a phone, with the Sarvam tools in an arc under the logo" width="24%">

</div>

Prabhav (ప్రభావ్, प्रभाव) means *impact*. It is our entry in the **Beta Testers** track of the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), 25 to 30 December 2026.

> [!TIP]
> **Open to everyone, and free to try.** No account or API key is needed. The live site shares one spending limit between all visitors, ₹300 in total, and shows "Rate limit hit" when it runs out. For regular use, [run your own copy](#run-it-locally) with your own Sarvam key.

## Contents

- **Start here:** [The problem](#the-problem) | [Try it in three minutes](#try-it-in-three-minutes) | [What you can make](#what-you-can-make) | [Who it is for](#who-it-is-for) | [Languages](#languages)
- **Under the hood:** [Sarvam APIs we call](#sarvam-apis-we-call) | [How it works](#how-it-works) | [What we measured](#what-we-measured)
- **The studios:** [Editor](#the-editor-a-timeline-and-an-agent-that-edits-it) | [Direct a line](#direct-every-line) | [Your own voice](#your-own-voice-in-every-language) | [Shorts](#shorts-clips-and-a-template-in-a-finished-video-out) | [Re-voice](#re-voice-the-same-video-another-language) | [Dialogue](#dialogue-describe-a-scene-hear-it-performed)
- **Trust:** [Safety, privacy and cost](#safety-privacy-and-cost) | [Accessibility](#accessibility) | [Testing](#testing) | [Known limits](#known-limits)
- **For developers:** [Run it locally](#run-it-locally) | [Deploy it](#deploy-it) | [Inside the code](#inside-the-code) | [Progress](#progress)

## The problem

Filming is easy now. Making the video speak is not.

- **One video, one language.** Reaching the next audience means recording, captioning and cutting all over again.
- **Flat voices.** Most synthetic voices read a line. They don't whisper it, hold it back or throw it.
- **Translated words lose their punch.** The meaning survives, but the rhythm and the echo don't.
- **Not everyone can use their voice.** Some creators can't speak, or would rather not.

Prabhav puts the whole job in one place. You edit by asking, direct every line the way you would direct an actor, and send the same video out in 11 languages. The voice can even be your own, once you have given permission aloud.

**What makes it different**

- **You direct the voice.** Each line can be whispered, cold, angry or shouted, performed again on its own, and compared take by take.
- **The agent edits the same timeline you do.** You can see each step, change it by hand, or undo everything at once.
- **A voice needs its owner.** Copying one takes spoken permission, and a voice taken from a video must match the person who gives it.
- **Your video stays with you.** Editing and export happen in your browser. Your video files are never uploaded.

## Try it in three minutes

No account, no key and no files of your own needed. We walked these steps with the built-in sample. The two requests to the agent and the export took about half a minute in all.

1. Open the [editor](https://prabhav-studio.vercel.app/editor) and press **Try our sample**.
2. Ask the agent: *"Give it a new Hindi voice, a title and captions, and make it punchy"*. The sample speaks Telugu. Watch each step land on the timeline, then press play.
3. Ask: *"Whisper the first line"*. Only that line is performed again.
4. Press **Voice** and open any line. Try **Angry** or **Slower**, then switch between the takes.
5. Press **Export** to get an MP4, made on your own device.

**To see more:** write a scene in [Dialogue](https://prabhav-studio.vercel.app/studio), or make a Short from your own clips in [Shorts](https://prabhav-studio.vercel.app/shorts).

## What you can make

| Studio | You bring | You get | Open |
|---|---|---|---|
| **Editor** | Videos, photos, sound, or a script | A finished video, edited by hand or by asking, with captions and versions in several languages | [/editor](https://prabhav-studio.vercel.app/editor) |
| **Shorts** | Up to 12 clips and a few sentences | A Short that is written, voiced and cut to the voice | [/shorts](https://prabhav-studio.vercel.app/shorts) |
| **Re-voice** | A video of up to 90 seconds | The same video, speaking another language | [/revoice](https://prabhav-studio.vercel.app/revoice) |
| **Dialogue** | A scene, spoken, typed or on a script page | Three original takes, performed, and a pitch video | [/studio](https://prabhav-studio.vercel.app/studio) |

## Who it is for

| If you are | You can |
|---|---|
| **A creator of Shorts or Reels** | Film once and post in several languages, with captions people can read even without knowing the script |
| **A small business owner** | Turn a few phone clips and three sentences into a Short with a local voice |
| **A teacher or trainer** | Give a lesson or demo of up to 90 seconds a new voice in another language |
| **A film writer, director or actor** | Hear a scene performed before anyone is on set, and pitch it with a short video |
| **An ad writer or audio storyteller** | Compare the same line whispered, cold or shouted, and keep the take that works |
| **Someone who can't speak, or prefers not to** | Do every step by typing and tapping, and let a voice perform your words |

## Languages

| | Languages | How far they are checked |
|---|---|---|
| **Voices, scripts and captions** | Telugu, Hindi, Tamil, Indian English | Native speakers. The ones we test with most |
| **Voices, scripts and captions** | Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia | Native speakers and speech tools |
| **Captions only** | Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi, Urdu | Native speakers |
| **Captions in English letters** | Any of the 10 Indian languages above that our voices speak | Every word compared with its original script |
| **Understood in your videos** | The 23 languages Saaras hears | Sarvam's own model |

That is all 23 languages Sarvam covers: 22 Indian languages and English. Native speakers have tried Prabhav in all of them. Captions are still translated by a model, so read them once before you publish. If something reads wrong in your language, [you can help](CONTRIBUTING.md).

## Sarvam APIs we call

Sarvam does the hearing, thinking and speaking in every studio. Nothing here is a mock-up: each row links to the code that makes the call. Prabhav is built around these products:

| Product | What it does here | API call | Code |
|---|---|---|---|
| **Sarvam's latest TTS model** | Performs every line with emotion, in 11 languages | `POST /text-to-speech` | [lib/voice.ts](lib/voice.ts) |
| **Bulbul** | Reads Prabhav's questions aloud, and performs a line if the main voice is busy | `POST /text-to-speech` | [lib/voice.ts](lib/voice.ts) |
| **Saaras** | Checks a speaker's permission before their voice is copied. Hears a spoken scene if Dictate can't. Times every word of a video in any of 23 languages. Its speaker separation checks that the person giving permission is the person in the video | `POST /speech-to-text`, `/speech-to-text/job/v1` | [lib/hear.ts](lib/hear.ts), [lib/same.ts](lib/same.ts) |
| **Sarvam 105B** | Reads the scene, and asks only what it leaves out | `POST /v1/chat/completions` | [lib/talk.ts](lib/talk.ts) |

It also uses:

| Product | What it does here | API call | Code |
|---|---|---|---|
| **Token Factory** (DeepSeek V4.1 Flash) | Writes, edits and directs the lines, looks at stills to choose the shots of a Short, spells captions in English letters, carries a video's words to another language, and turns an editing request into steps | `POST /v2/chat/completions` | [lib/writing.ts](lib/writing.ts), [lib/rework.ts](lib/rework.ts), [lib/short.ts](lib/short.ts), [lib/recast.ts](lib/recast.ts), [lib/agent.ts](lib/agent.ts) |
| **Sarvam Prism** | Scores the drafts, so only the best are performed | `POST /v2/systemone` | [lib/writing.ts](lib/writing.ts) |
| **Document AI** | Reads a script page from a photo or PDF | `POST /doc-ai/v1/job/parse` | [lib/scan.ts](lib/scan.ts) |
| **Sarvam Dictate** | Turns natural talking into finished text: a script, a scene or an editing request. "Um"s, repeats and corrected mistakes are left out, and names are spelled your way | `POST /v2/dictate` | [lib/dictate.ts](lib/dictate.ts) |
| **Mayura / Sarvam Translate** | Sarvam Translate translates captions into 12 languages our voices don't speak yet | `POST /translate` | [lib/letters.ts](lib/letters.ts) |
| **Transliteration** (same product) | Gives a second opinion on captions in English letters, when a word doesn't sound right | `POST /transliterate` | [lib/letters.ts](lib/letters.ts) |
| **Voice cloning** (Content Studio) | Performs lines in your own voice, and speaks your video in up to 11 languages with it, with recorded permission | `POST /voices/clone` | [lib/voice.ts](lib/voice.ts) |

Every request goes to `https://api.sarvam.ai` through one function, `call`, in [lib/sarvam.ts](lib/sarvam.ts). To see them all:

```bash
git grep -nE 'call\(["`]/|path: "/v' lib
```

The performed lines on the home page and in the sample Short were made with these same calls, using Sarvam's latest TTS model. Its ID is a server setting, so it isn't in this repo.

### How we push the latest TTS model

We are testing it as beta users, so Prabhav is built to find its range.

- **Emotion is chosen line by line,** by a writer, the agent or you. Eight moods and three paces can be directed.
- **A whole line is one recording.** Joining separate clips made the pitch jump between feelings, as if two people were speaking.
- **Flat takes are caught by code.** We measure how much the pitch and loudness move. In Dialogue, a flat take is recorded once more and the livelier one is kept.
- **It doesn't stop when the model is busy.** The same speaker carries on with Bulbul, the public model.

## How it works

```mermaid
flowchart TB
  E["<b>Your browser</b><br/>Edits, draws and exports the video"]
  G["<b>Prabhav's server</b><br/>Is this a person? Is there budget left?"]
  H["<b>Hear</b><br/>Saaras<br/>Dictate<br/>Document AI"]
  T["<b>Think</b><br/>Sarvam 105B<br/>Token Factory<br/>Prism, Translate"]
  V["<b>Speak</b><br/>Latest TTS model<br/>Bulbul<br/>Voice cloning"]
  E -- "sound, words, small stills" --> G
  G -- "words, plans, recordings" --> E
  G --> H
  G --> T
  G --> V
```

- **The browser does the heavy work.** It decodes, draws, mixes and exports the video, so there is no video server to pay for, and your video files are never uploaded.
- **The server is thin.** It holds the key, checks each request, calls Sarvam and checks what comes back.
- **Models suggest and code checks.** The agent can only answer with steps from a fixed list, lines in the wrong script are removed, and lines quoted from a script page must really be on it.

## What we measured

From our own test runs on a laptop. Your times will vary with the connection and the length of the video.

| Task | Time | Sarvam cost |
|---|---|---|
| Write a scene in Dialogue | About 4 seconds | About ₹0.21 |
| Make a Short, from click to video | About 10 seconds | About ₹0.71 to ₹1.00 |
| Re-voice a 13-second video | About 6 seconds | ₹0.45 to ₹0.55 |
| An agent request with five changes | About 3 seconds | Not measured |
| Check a voice before copying it | About 7 seconds | Not measured |
| Speak a 12-second video in three languages, in one voice | About 7 seconds | Not measured |
| Export a 27-second video | 6 seconds | Free, on your device |

## The editor: a timeline, and an agent that edits it

<img src="docs/editor.jpg" alt="The video editor: a tea stall video with Telugu captions and voices on a timeline, and the agent's finished steps beside it" width="820">

Add videos, photos and sound, and edit them on a timeline: cut, trim, split, reorder, change speed, layer pictures, and animate anything with keyframes. Or tell the agent what you want, by voice or text, in any language.

**The agent works on the same timeline you do.** For "cut the pauses, voice it in Telugu and make it punchy":

1. **Read.** It gets a short list of your clips, their times and the words said in them. It never sees the picture.
2. **Plan.** It answers with steps from a fixed list of 16, such as cut, title, captions, voice or direct. Each one is checked before it runs.
3. **Edit.** Your browser makes the changes and ticks off each step. One press undoes all of them.

If a request depends on what is said, it listens first. When a clip moves or gets shorter, its captions and voices move with it.

<details>
<summary><b>Captions: from the voice or from a script, in six styles</b></summary>

**Captions start one of two ways:**

- **From the video's voice.** Saaras v4, Sarvam's newest speech model, times every word. You can give it names to spell right, and "uh" and "um" are left out. Only the sound is sent.
- **From a script,** for videos with no speech. Paste your own, or describe the video and have one written to its length. An AI voice can read it, and each caption follows the moment its words are really said. You can also just speak your script: Sarvam Dictate keeps what you meant ("we open at six, no sorry, five" becomes "We open at 5"), and your exact words are one tap away.

**Captions in the letters your viewers read.** Many people understand a language but can't read its script. Choose **English letters**, and Telugu, Hindi or Tamil speech gets captions the way people type in a chat: "okasari randi, taagi chudandi". The consonants of every word are checked against the original script, so a different word can't slip in, and each word keeps its moment.

**Twelve more caption languages:** Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi and Urdu, by Sarvam Translate. Urdu and Kashmiri are laid out from right to left, Santali is written in Ol Chiki and Manipuri in Meetei Mayek. Sindhi is written in Devanagari. Native speakers have checked these.

Together that is every language Sarvam covers: Prabhav understands speech in 23, speaks 11 and writes captions in all 23.

Then pick one of six caption styles, drawn with your own words on your own video: Highlight, Label, Pop, Ribbon, Cinema and Signboard. Telugu is set in Ramabhadra, Baloo Tammudu 2 and Noto Serif Telugu, and every style works in all 23 languages.

</details>

<details>
<summary><b>Looks: Poster, Signal and Kolam</b></summary>

**Three looks,** besides a simple one, are drawn by the same code in the preview and in the finished file:

- **Poster** puts one giant word at a time behind the person speaking. Your browser finds the person itself.
- **Signal** uses thin lines and one accent, and lights up each word as it is said.
- **Kolam** draws one line that loops around a grid of dots, the way a sikku kolam is made, and opens each new shot through the dots.

Your files stay in your browser, and so does your project, so you can close the page and carry on later. In our tests on a laptop, a request with five changes took about 3 seconds, a new Telugu voice with captions about 5, and a 27-second video exported in 6.

</details>

## Direct every line

<img src="docs/direct.jpg" alt="Directing a dub: four Telugu lines listed on the left, one of them shouted, with moods, pace and earlier takes to choose from on the right" width="820">

A dub shouldn't sound like one long reading. Open any line the AI voice says and choose how it should be performed. Only that line is recorded again.

- **Say it** warm, whispered, cold, angry, shouted, sad, afraid or unsure, at a slower, natural or faster pace.
- **Change its words.** If your captions show what the voice says, they change with it.
- **Keep every take.** The last eight stay with the line, so you can switch between them and pick the best.
- **Or just ask:** "Whisper the first line", "Say all of it angrily and a bit faster".

Each take is fitted into the time the line has. If it still runs into the next one, the editor says by how much. Your own copied voice takes its mood from the recording you gave, so there you can change its pace and words, not its mood.

## Your own voice, in every language

Lend your voice once, and your video speaks every language you pick in it.

1. **Lend it.** Copy it from the part of the video where you talk the most, or read a few sentences from the screen. Either way, you read your permission aloud first.
2. **Listen.** Hear the copy say hello in any language. It's used only after you say it sounds like you.
3. **Choose languages.** Each becomes a version of the same video, with its own voice and captions. Switch between them, edit each one, and export them all together.

In our local tests, checking a voice took about 7 seconds and three languages of a 12-second video took about 7 more. Your voice stays in the page's memory and is gone when you close it. The lines it spoke stay in your project.

```mermaid
flowchart LR
  A[Read your permission aloud] --> C{Saaras:<br/>all the words said?}
  C -- no --> A
  C -- yes --> W{Where is the voice from?}
  W -- your video --> D{Speaker separation:<br/>one person in both?}
  D -- no --> S[Refused.<br/>Read a sample instead]
  D -- yes --> H[Hear the copy say hello]
  W -- a read sample --> H
  H -- sounds like me --> L[One version of the video<br/>for each language]
```

<details>
<summary><b>Your voice, or your actor's, in the dialogue studio and Shorts</b></summary>

Record once, for about 10 seconds, and the copy performs your takes, every shot of a Short and all 11 languages. The speaker reads a short passage aloud. In it they say the voice is theirs, agree to an AI copy, and speak three words picked at random. Saaras checks that all of it was said. The copy is made from that same recording, so a film clip or an old interview can't be used.

The recording is not saved as a voice at Sarvam, and Prabhav does not store it. The browser sends it with each take, along with a signed pass that fits only that recording and expires after 12 hours.

</details>

## Shorts: clips and a template in, a finished video out

<img src="docs/short.png" alt="The Shorts studio's storyboard: a finished tea stall Short beside its shots, lines and captions" width="820">

Creators of Shorts and Reels need a voice that sounds real, and hours of cutting. In the Shorts studio you add up to 12 clips, pick a template and say what the video is about.

1. **Look.** Your browser goes through each clip, finds its cuts and its clearest moments, and makes small numbered stills.
2. **Write.** A model that can see the stills picks a shot for each part of the template and writes what the voice says, in any of the 11 languages.
3. **Check.** A second pass compares every name, number, time and price with what you said, and corrects the line if it doesn't match. Clock times such as 4:30 are given to the model in words, because models often get them wrong.
4. **Perform.** The whole Short is one recording, so it sounds like one person telling it.
5. **Cut.** The cuts follow the voice: each part starts when its line does. Captions wait in the pauses.

You can change a shot, the words on screen or the voice, or ask for different words.

<details>
<summary><b>Templates, and what a Short costs</b></summary>

**Templates.** Five are built in: hook and twist, film pitch, three things, local business, and before and after. You can write your own, one part on each line. Or bring a video whose pace you like: Prabhav copies only when it cuts, never its pictures, words or sound.

In our tests a Short took about 10 seconds from click to video. Writing cost ₹0.11 to ₹0.15 and the voice about ₹0.60 to ₹0.85. The four sample clips in [public/samples](public/samples) were drawn for this project, and the tea stall in them is made up.

</details>

## Re-voice: the same video, another language

Bring a video of up to 90 seconds, spoken in any of the 23 languages Saaras understands. Prabhav gives it a new voice in any of 11.

**Your video never leaves your device.** Only its sound and its words go to Sarvam.

1. **Listen.** Saaras writes down what is said and when, word by word. You can correct it, or skip this and type the words yourself.
2. **Carry.** Each line is rewritten in the new language, with about as many words as its moment allows. Words already in the right language are kept as they are.
3. **Perform.** Sarvam's latest TTS model reads the lines in as few recordings as possible, so it sounds like one person.
4. **Fit.** Saaras listens to the new recording to find each line, and your browser puts it where the old one was. A line that is too long loses its long pauses first, then starts a moment early, and only then is said faster, without changing its pitch. If it still doesn't fit, you are told which line to shorten.
5. **Finish.** Your browser adds captions and an "AI voice" label, keeps the original sound between the lines, and makes the MP4 in the shape your video had.

You can change any line, its feeling or the voice, and update the video. Only what changed is recorded again. In our tests a 13-second video took about 6 seconds and cost ₹0.45 to ₹0.55.

It doesn't change lip movements yet, so it suits narration, demos and lessons better than close-ups of someone talking.

## Dialogue: describe a scene, hear it performed

A line can look strong on paper and fall flat when spoken. Writers usually find that out late, once an actor is in the room.

It gets harder across languages. Many great lines depend on how words echo each other, and a literal translation keeps the meaning but loses the punch.

1. **Listen.** Describe the scene by voice or text, for example in Telugu mixed with English. Or scan a script page from a photo or PDF.
2. **Ask.** Prabhav asks up to three questions, only about what is missing. You can skip them. It also shows how it understood the scene, so you can correct it before anything is written.
3. **Perform.** You hear three original takes, each with a different attitude.
4. **Cast.** Pick a voice, or let your actor lend theirs and hear the lines as they would say them.
5. **Push.** Ask for "more intense", "shorter" or "more local" and get a new take.
6. **Carry.** Hear the line in another language, rewritten so it keeps its punch.
7. **Pitch.** Add a title and a picture, and export a short video where the words arrive as the voice says them. It can carry the same line through several languages.

Your scenes, lines and takes are saved in your browser, so you can come back to them without paying for them again.

### How a scene moves through Sarvam's products

```mermaid
flowchart TB
  A[Speak a scene] --> B[Sarvam Dictate<br/>writes what you meant]
  P[Scan a script page] --> D[Document AI<br/>reads the page]
  T[Type a scene] --> C
  B --> C[Sarvam 105B<br/>asks what is missing]
  D --> C
  C --> W[Token Factory<br/>writes 16 lines]
  W --> R[Sarvam Prism<br/>scores them]
  R --> X[Token Factory<br/>directs the best 3]
  X --> V[Sarvam's latest TTS model<br/>performs them]
  X --> Y[Voice cloning<br/>your own voice]
```

<details>
<summary><b>An example</b></summary>

> **Writer:** ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Punchy dialogue కావాలి.
>
> *An action scene. One hero, twenty villains. I need a punchy dialogue.*

| Language | Line | The echo |
|---|---|---|
| Telugu | భయపడటం నాకు రాదు... భయపెట్టడం నీకు చేతకాదు! | bhayapadatam, bhayapettadam |
| Hindi | डरना मुझे आता नहीं... डराना तुझे आता नहीं! | darna, daraana |

*I don't know how to fear. You don't know how to cause it.*

This sample was written by hand to show the goal. It is not output from the app.

</details>

<details>
<summary><b>Speech from a real place: 13 regional ways of speaking</b></summary>

Choose where a character is from, and the lines follow how people talk there. If your scene names a town we know, Prabhav offers its speech.

| Language | Places |
|---|---|
| Telugu | Telangana, Rayalaseema, Godavari, Uttarandhra |
| Hindi | Mumbai, Haryana, Kanpur and Lucknow, Bihar, Hyderabad |
| Tamil | Chennai, Kongu (Coimbatore), Madurai, Tirunelveli |

Each place is a short list of pairs: the everyday form and the local one. Studies found that [matched pairs](https://arxiv.org/abs/2512.14179) and [rules, words and a check together](https://arxiv.org/abs/2511.21761) help models write dialects. In our test runs, writing a scene with a place cost ₹0.22 to ₹0.29, against about ₹0.21 without.

**These lists still need native speakers.** Some forms come from published pages, others from general knowledge, and none has been reviewed by a speaker of that dialect yet. If one is wrong, please correct [lib/places.ts](lib/places.ts).

You can also choose the kind of film. A thriller and a family drama want different things from the same scene.

</details>

<details>
<summary><b>How a line gets written</b></summary>

1. **Two writers draft in parallel**, 16 lines in all. Each looks for the line somewhere different, using eight techniques such as reversal, understatement and silence. They are asked for lines another writer would be unlikely to think of.
2. **Code checks** remove lines in the wrong script, near copies and stray markup.
3. **A script editor** strikes out lines that contradict the scene or break the grammar, while **Prism** scores sense, punch, natural speech and originality.
4. **A director** decides how each line is played: its feeling, where it turns, the pauses and a note for the actor. It may change punctuation, never words.
5. **Sarvam's latest TTS model** performs the whole line in one breath. Code measures the movement in pitch and loudness. If the take is flat, it is recorded once more and the livelier one is kept. If the main voice is busy, the same speaker is used on Bulbul, the public model.

In our local tests the lines take about 4 seconds.

</details>

<details>
<summary><b>How a script page is read</b></summary>

A photo or PDF is read by Document AI. A model then finds the scenes, the people and their lines. Code checks every quoted line against the page, so nobody's script is misquoted. You pick who speaks, correct the scene, and only then does writing start. The page is treated as story, never as instructions, and Prabhav does not store it.

</details>

<details>
<summary><b>Keeping the cost of writing down</b></summary>

Writing a scene cost ₹0.41 in our first version. It now costs about ₹0.21, measured on two test scenes.

- **Fewer, more varied drafts.** Asking a model for its own unlikely answers brings back variety that training squeezes out ([Verbalized Sampling](https://arxiv.org/abs/2510.01171)). Two writers now do the work of three.
- **Stop when it's good enough.** A third writer runs only if fewer than three lines hold up, and a second recording is made only if the first is flat. The idea comes from [FrugalGPT](https://arxiv.org/abs/2305.05176) and work on [stopping best-of-N early](https://arxiv.org/abs/2611.26413).
- **Nothing is made unheard.** The first take is ready when you see it. The next is made while you listen, and the extra lines are directed only when you open them.

</details>

## Safety, privacy and cost

### Cost

- **Every paid request reserves its cost first.** Shared counters stop the whole app at ₹300 in total, one device at ₹12 a day and one network at ₹40 a day, even when many requests arrive at once. The real cost replaces the reserved one afterwards. Costs come from Sarvam's public prices.
- **"Rate limit hit."** That is what the app shows at any of these limits, or when too many requests arrive in a minute. The ₹300 doesn't reset. We raise it with `TOTAL_BUDGET_INR`.
- **Reviewers can skip the daily shares.** `pnpm judge-link https://your-site 14` prints a private link that lasts 14 days. The ₹300 total still applies to it.
- **No counters, no spending.** If the counters can't be reached, the public site stops paid work.
- **People, not scripts.** Vercel BotID checks each request without a puzzle.

### Voices

- **In the dialogue studio and Shorts, a copied voice only says our own lines.** Each line carries a signature, so a person's voice can't be used there to read out other text. Re-voice only uses Sarvam's voices.
- **In the editor, your copied voice says your own words,** so it needs a different permission, read aloud, that names videos and other languages. Permission for one use doesn't work for the other.
- **A voice from a video is copied only for the person in it.** The server compares the permission with the video, and refuses if it hears two people or can't be sure. In our tests with Sarvam's stock voices it refused all 15 comparisons between different people of the same gender, and accepted all 9 of the same person. With heavy noise added it wrongly refused the right person in 3 of 6, who can then read a sample instead. It isn't proof of identity, and it can't tell a live person from a good recording of them.

### Privacy

- **Little is kept.** Scenes and takes stay in your browser, and an actor's voice is gone when you close the page. Videos are made on your device and always say that the voice is AI. For a Short, small stills from your clips go to Sarvam. For a re-voiced or edited video, its sound and words do. The clips and videos themselves don't leave your device. The counters hold amounts against scrambled IDs, never words, sound or IP addresses.

## Accessibility

The target is WCAG 2.2 AA: full keyboard use, screen reader support, correct language on every line, text for all audio, no sound without a tap, and reduced motion.

On the page, the lettering follows the delivery. A whisper is thin and narrow, and a shout is wide and heavy. The delivery is always written in words too.

## Testing

`pnpm test` runs 109 tests in a few seconds. They never call Sarvam, so they are free.

| What is covered | Tests |
|---|---|
| Lines, voices, permission and signatures | [core](tests/core.test.ts), [same](tests/same.test.ts) |
| Timeline edits, versions, takes and the agent's steps | [editor](tests/editor.test.ts), [agent](tests/agent.test.ts) |
| Fitting speech to a video, scripts and captions in English letters | [revoice](tests/revoice.test.ts), [script](tests/script.test.ts), [letters](tests/letters.test.ts) |
| Shorts, regional speech and the home page | [shorts](tests/shorts.test.ts), [places](tests/places.test.ts), [hero](tests/hero.test.ts) |
| Spending limits, with many requests at the same moment | [limits](tests/limits.test.ts) |

We also run new editor features in a real browser, at computer and phone sizes. That run looks for errors, sideways scrolling and accessibility problems with [axe](https://github.com/dequelabs/axe-core). `pnpm eval` writes lines for 15 test scenes, so a change to the writing can be compared.

## Known limits

- Re-voicing doesn't change lip movements. It suits narration, demos and lessons better than close-ups.
- Everything was tested with Sarvam's own voices. A copied voice hasn't been tried with a real person's recording yet.
- Titles in the editor aren't translated when you make another language. If you cut the video afterwards, make the other languages again.
- We test in Chromium on a computer, at phone sizes too. Safari, Firefox and real phones still need a full check.

## Run it locally

**You need:** [Node.js](https://nodejs.org) 22 or later, [pnpm](https://pnpm.io/installation), and a key from the [Sarvam dashboard](https://dashboard.sarvam.ai). A recent Chrome or Edge works best, because videos are made in the browser.

**1. Get the code**

```bash
git clone https://github.com/LuckysHorizon/prabhav.git
cd prabhav
pnpm install
cp .env.example .env.local
```

**2. Fill in `.env.local`.** Only two settings are needed: `SARVAM_API_KEY`, and `SESSION_SECRET`, which this prints:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**3. Start it**

```bash
pnpm dev
```

Open http://localhost:3000. The home page works without a key; the studios need one. On your own computer the limits are counted in memory, so no database is needed.

### Settings

| Setting | Needed | What it is |
|---|---|---|
| `SARVAM_API_KEY` | Yes | From the [Sarvam dashboard](https://dashboard.sarvam.ai) |
| `SESSION_SECRET` | Yes | Any random text of 32 characters or more. It signs takes and voice permissions |
| `SARVAM_TTS_MODEL` | No | The ID of Sarvam's latest TTS model. Without it, Bulbul is used |
| `TOTAL_BUDGET_INR` | No | The most the app may ever spend, in rupees. 300 if left out |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | On a public site | Shared counters for the limits (Upstash Redis). Without them a public site stays closed |

### Commands

| Command | What it does |
|---|---|
| `pnpm test` | Checks the core logic. Free, and doesn't call Sarvam |
| `pnpm typecheck` | Checks the types |
| `pnpm build` | Makes the production build |
| `pnpm eval` | Writes lines for 15 test scenes, and uses a little credit |
| `pnpm judge-link <site> <days>` | Prints a private link without the daily limits, for people reviewing the app |

### If something goes wrong

| What you see | What to do |
|---|---|
| "Rate limit hit" | One of the limits was reached. On your own computer, restart the app to clear the counts, or raise `TOTAL_BUDGET_INR` |
| The voices sound plainer than on the live site | `SARVAM_TTS_MODEL` is empty, so Bulbul is speaking. It works, with less emotion |
| "The studio isn't connected to Sarvam yet" | A key or `SESSION_SECRET` is missing. On a public site, the database may be missing too. Add it, then start or deploy again |
| A video won't open or export | Try a recent Chrome or Edge, and an MP4 file |

## Deploy it

1. Import the repo in [Vercel](https://vercel.com/new).
2. Add `SARVAM_API_KEY` and `SESSION_SECRET`, and any optional settings you want.
3. Connect an Upstash Redis database from the Vercel Marketplace. It fills in the two `KV_` settings. Without it, a public site stays closed.
4. Deploy. [vercel.json](vercel.json) runs the server in Mumbai, close to its users.

## Inside the code

Next.js, React and TypeScript, hosted on Vercel. Videos are made in the browser with [Mediabunny](https://mediabunny.dev), and [MediaPipe](https://github.com/google-ai-edge/mediapipe) finds the person for the Poster look, served from our own site. Type is set in [Anek](https://github.com/EkType/Anek), an open-source family that covers all ten scripts used here.

```text
app/
  page.tsx, stage.tsx   the home page and its opening
  editor/               timeline, captions, voices, agent and export
  shorts/               clips, templates and storyboard
  film/                 the launch film and its player
  revoice/              a new voice for a finished video
  studio/               dialogue: scene, questions, takes, pitch video
  looks/                titles, captions and transitions, drawn in the browser
  api/                  server routes, the only code that talks to Sarvam
lib/                    writing, voices, permission checks, limits
tests/                  run without calling Sarvam
evals/                  15 test scenes for the writing
public/                 samples, the launch film, home page recordings and pictures
```

<details>
<summary><b>Server routes</b></summary>

| Route | What it does |
|---|---|
| `/api/listen` | Turns a spoken scene, script or request into finished text |
| `/api/captions` | Writes captions in English letters, or in a language only captions have |
| `/api/scan` | Reads a script page |
| `/api/questions` | Asks what the scene leaves out |
| `/api/takes`, `/api/more` | Write the lines, and direct extra ones when opened |
| `/api/speak` | Performs a take |
| `/api/rework` | Pushes a line, or carries it to another language |
| `/api/say` | Reads a question aloud |
| `/api/short` | Plans and writes a Short |
| `/api/revoice/hear`, `/words`, `/voice` | Time the words of a video, carry them to another language, and voice them |
| `/api/revoice/script` | Writes a script for a video with no speech |
| `/api/voice` | Gives the permission passage, and checks the recording |
| `/api/voice/speak`, `/api/revoice/own` | Perform lines in a lent voice |
| `/api/edit` | Turns an editing request into steps |

Every paid route goes through [lib/gate.ts](lib/gate.ts), which checks for bots and reserves the cost first.

</details>

## Progress

**Done**

- [x] **Editor:** timeline, keyframes, an agent, six caption styles and three looks
- [x] **Direct a line:** eight moods, three paces, new words, and takes to compare
- [x] **Voices:** 11 languages, and your own voice with recorded permission
- [x] **Captions:** English letters, and 12 languages the voices don't speak yet
- [x] **Languages:** all 23 checked by native speakers
- [x] **Scripts:** pasted, written for you, or spoken with Sarvam Dictate
- [x] **Shorts and Re-voice:** clips to a finished Short, and a video to another language
- [x] **Dialogue:** typed, spoken or scanned scenes, regional speech, saved scenes and pitch videos
- [x] **Limits:** a ₹300 total budget, daily shares and bot checks
- [x] **Live:** the site is open to everyone

**Next**

- [ ] Speakers of each dialect check the regional speech in Dialogue
- [ ] Try the copied voice with a real person's recording
- [ ] Full checks in Safari, Firefox and on real phones
- [ ] Accessibility review with people who use assistive technology
- [ ] A longer demo that walks through every studio

## Licence and contributing

The code is under the [Apache License 2.0](LICENSE). You can use, change and build on it. [CONTRIBUTING.md](CONTRIBUTING.md) says where help matters most, and [NOTICE](NOTICE) lists the work this builds on.

## Author

Built by [LuckysHorizon](https://github.com/LuckysHorizon) for the Sarvam Year-End Hackathon. Found a problem or have an idea? [Open an issue](https://github.com/LuckysHorizon/prabhav/issues).
