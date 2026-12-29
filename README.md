<div align="center">

<h1><picture><source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png"><img src="docs/logo-light.png" alt="Prabhav" width="330"></picture></h1>

**Film once. Edit it by asking. Let it speak 11 languages, with captions in 23.**

**[Open Prabhav](https://prabhav-studio.vercel.app)** &nbsp;|&nbsp; **[Watch the demo](https://prabhav-studio.vercel.app/demo)** &nbsp;|&nbsp; [Run it yourself](#run-it-locally)

Live site: <https://prabhav-studio.vercel.app><br>
Demo video: <https://prabhav-studio.vercel.app/demo>

<a href="https://prabhav-studio.vercel.app/demo"><img src="docs/demo.jpg" alt="Play the Prabhav demo, 3 minutes 20 seconds" width="97%"></a>

**[Every tool at work, in 3 minutes 20 seconds](https://prabhav-studio.vercel.app/demo).** Every screen is a real recording of the app. One tea stall clip becomes a finished video, gets a Telugu voice from the editor’s agent, speaks Tamil, and is described for people who can’t see it. You also hear what we learned about long whispers.

</div>

Prabhav (ప్రభావ్, प्रभाव) means *impact*. It is a creator studio built on Sarvam AI for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), **Beta Testers** track.

## Try it in a minute

It's open to everyone. No account, key or files needed.

1. Open the [home page](https://prabhav-studio.vercel.app) and press **Try our sample**. A clip of someone speaking Hindi comes back finished: the quiet is cut, captions are on and it has a title.
2. Press **Get it ready to post** for a cover, titles and the words that go with it.
3. Press **Open in the full editor** and ask: *"Give it a new Telugu voice and make it punchy"*. Watch each step land on the timeline, then press play.
4. Ask: *"Whisper the first line"*. Only that line is performed again.
5. Press **Export**. Your device makes an MP4 when it can encode H.264 and AAC, or WebM when it supports VP9 or VP8 with Opus instead.

**Or just say it.** Press **Talk to Saathi** on any page and say "Change the sample video to Tamil". Saathi opens the right tool, presses the buttons where you can see it, and tells you when it is ready.

**Send a voice message:** open [Voice message](https://prabhav-studio.vercel.app/message), press **An apology**, then **Make my voice message**. Each sentence gets its own feeling, and you can change any of them.

**Then try:** let the [Access agent](https://prabhav-studio.vercel.app/access) open a video to people who can't hear or see it, do it all by talking with [Saathi](https://prabhav-studio.vercel.app/saathi), hear a video described aloud in [Describe](https://prabhav-studio.vercel.app/describe), a film scene in [Dialogue](https://prabhav-studio.vercel.app/studio), or your own clips in [Shorts](https://prabhav-studio.vercel.app/shorts).

<p align="center">
<img src="docs/home-desktop.png" alt="Prabhav's home page on a computer: the Prabhav logo and headline over a sunset valley, a film line you can hear whispered, cold or shouted, and a row of the Sarvam tools it's made with" width="72%"> <img src="docs/home-mobile.png" alt="The same page on a phone, with the Sarvam tools in an arc under the logo" width="24%">
</p>

## Voice Director

Start with the [recorded whisper comparison](https://prabhav-studio.vercel.app/lab). You can hear the difference before spending any API credits.

| Try this | What to listen for |
| --- | --- |
| [Editor](https://prabhav-studio.vercel.app/editor) → Adjust | Select a generated voice line. Change its emotion, pace or opening sound and listen to the new take. |
| [Voice Lab](https://prabhav-studio.vercel.app/lab) | Choose any of 11 languages and switch between two whispers at the same relative position. Finish both to rate them, or skip to reveal how each was made. **Generate a live pair** uses five live requests. |
| Editor → Character & pronunciation | Set a voice per language. Enter the on-screen spelling under **Written** and its pronunciation under **Say as**. Preview before recording the selected lines. |
| [Re-voice](https://prabhav-studio.vercel.app/revoice) → Direct the dub | Check each speaker and emotion. Choose **Record & check timing**, listen to marked lines, then render the reviewed dub. |
| [Describe](https://prabhav-studio.vercel.app/describe) | Switch between neutral, warm and energetic narration. Preview with the original audio and check how long the picture waits. |

For a presentation, use the [one-minute walkthrough](docs/DEMO.md) and the [recorded Hindi comparison](https://prabhav-studio.vercel.app/demo#narration). The recorded examples work when the speech service is unavailable.

### Voice Lab in 11 languages

On your first visit, a short animated walkthrough shows how to choose a language, compare takes, rate them and generate a new pair. Skip or finish it to dismiss it on this browser. Select **Show me around** to replay it.

[Voice Lab](https://prabhav-studio.vercel.app/lab) includes recorded and live pairs in Telugu, Hindi, Tamil, Indian English, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi and Odia. Switching languages loads a recorded pair without spending credits. The same speaker reads the same script at the same pace in both takes. One uses a single request and the other uses four. Playback order is randomized and levels are matched. Save a rating before changing language. Reports include the language and speaker without the script or recording.

In one run, splitting reduced detectable pitch in 10 of 11 pairs. Marathi went from 9% to 15% voiced. Saaras aligned all 22 takes, with possible word differences in Marathi and Kannada. Ask fluent listeners to judge pronunciation and naturalness. These measurements are for one script per language.

To replace the recorded set, run `node --env-file=.env.local scripts/audition.ts` (55 paid TTS calls). Run `node --env-file=.env.local scripts/check-lab.ts` for a paid speech recognition check of all 22 tracks.

### Verify the voice pipeline

Run `pnpm test` and `pnpm build` first. The following optional checks use paid requests and require a server-side `SARVAM_API_KEY` and a distinct `SARVAM_TTS_MODEL` for Sarvam's latest TTS model in `.env.local`.

```sh
node --env-file=.env.local scripts/check-direction.ts
node --env-file=.env.local scripts/check-character.ts
node --env-file=.env.local scripts/check-dub.ts
```

These check direction, whisper generation, narration, pronunciation and multilingual timing. Recognition can catch missing words. Ask fluent listeners to judge naturalness and emotion. For export verification, open the downloaded video in a second player and check the first and last lines, caption spelling and timing through picture holds.

## New here? It shows you around

You don't need to have edited a video before, or to read this page first.

<p align="center">
<img src="docs/walkthrough.png" alt="The editor on a first visit: the page is dimmed, a cursor points at the agent's panel, and a card says 'Just ask for a change' with an example being typed" width="820">
</p>

- **Start from what you want to make.** The home page asks, and each answer opens one tool.
- **A walkthrough in every tool.** The first time you open one, a cursor moves to each part while a short card says what it does. Skip it at any point.
- **Help on every tool.** It holds the first steps for that tool, quick answers you can search, and **Show me around** to see the walkthrough again.
- **Voice message:** write a message the way you text, and send it in a voice that means it, on WhatsApp or anywhere. [Try it](https://prabhav-studio.vercel.app/message).
- **Make my video:** add what you filmed and get a finished video back, with the quiet cut, captions, a title, a cover and words to post it with. [Try it](https://prabhav-studio.vercel.app/make).
- **All ten tools in one menu,** each with a line on what it does.
- **From one tool to the next.** When a video of up to 90 seconds is finished, **What next?** sends it on to get another language, a spoken description or an access check, with no download in between.

The walkthrough and Help are in English for now. They never call Sarvam, so they cost nothing.

## The problem

Filming is easy now. Making the video speak is not.

- **One video, one language.** Reaching the next audience means recording, captioning and cutting all over again.
- **Flat voices.** Most synthetic voices read a line. They don't whisper it, hold it back or throw it.
- **Translated words lose their punch.** The meaning survives, but the rhythm and the echo don't.
- **A message loses its feeling when a machine reads it.** A screen reader says "I miss you" and "the meeting is at four" in the same voice.
- **Not everyone can use their voice.** Some creators can't speak, or would rather not.
- **A video says little to someone who can't see it.** What happens on screen is rarely said aloud, least of all in an Indian language.

Prabhav puts the whole job in one place. You edit by asking, direct every line the way you would direct an actor, and send the same video out in 11 languages. The voice can even be your own, once you have given permission aloud.

**What makes it different**

- **You direct the voice.** Each line can be whispered, cold, angry or shouted, performed again on its own, and compared take by take.
- **The agent edits the same timeline you do.** Named cursors show each cut, caption and voice as it is made. You can see each step, change it by hand, or undo everything at once.
- **A voice needs its owner.** Copying one takes spoken permission, and a voice taken from a video must match the person who gives it.
- **Your video stays with you.** Editing and export happen in your browser. Your video files are never uploaded.

## Built on Sarvam

**Every AI call goes to Sarvam.** It hears, reads, plans, writes, scores, translates and speaks. No other AI service is used. One request in the editor takes this path:

```mermaid
flowchart LR
  A["You ask<br/>by voice or text"] --> B["<b>Dictate</b><br/>writes what you meant"]
  B --> C["<b>Token Factory</b><br/>plans the edit"]
  C --> D["<b>Saaras</b><br/>times every word"]
  D --> E["<b>Token Factory</b><br/>carries the lines"]
  E --> F["<b>Latest TTS model</b><br/>performs them"]
  F --> G["<b>Your browser</b><br/>makes the video"]
```

| Product | What it does here | API call | Code |
|---|---|---|---|
| **Sarvam's latest TTS model** | Performs every line with emotion, in 11 languages | `POST /text-to-speech` | [lib/voice.ts](lib/voice.ts) |
| **Bulbul** | Reads Prabhav's questions, Saathi's fixed phrases and the voice agent's replies, and takes over if the main voice is busy | `POST /text-to-speech` | [lib/voice.ts](lib/voice.ts) |
| **Saaras** | Times every word of a video in 23 languages, hears what you ask Saathi or the voice agent for, checks that a voice message says every word, and checks spoken permission before a voice is copied | `POST /speech-to-text`, `/speech-to-text/job/v1` | [lib/hear.ts](lib/hear.ts), [lib/same.ts](lib/same.ts) |
| **Sarvam 105B** | Reads a film scene, and asks only what it leaves out | `POST /v1/chat/completions` | [lib/talk.ts](lib/talk.ts) |
| **Token Factory** (DeepSeek V4.1 Flash) | Plans edits, writes and directs lines, picks shots and describes videos from stills, understands requests to Saathi, plans each step of the voice agent, reads the feeling of a message, and carries words between languages | `POST /v2/chat/completions` | [lib/agent.ts](lib/agent.ts), [lib/writing.ts](lib/writing.ts), [lib/short.ts](lib/short.ts), [lib/describe.ts](lib/describe.ts), [lib/saathi.ts](lib/saathi.ts), [lib/pilot.ts](lib/pilot.ts), [lib/moments.ts](lib/moments.ts), [lib/recast.ts](lib/recast.ts) |
| **Sarvam Prism** | Scores 16 drafts, so only the best are performed, and ranks the moments of a long video | `POST /v2/systemone` | [lib/writing.ts](lib/writing.ts), [lib/moments.ts](lib/moments.ts) |
| **Document AI** | Reads a script page from your camera, a photo or a PDF | `POST /doc-ai/v1/job/parse` | [lib/scan.ts](lib/scan.ts) |
| **Dictate** | Turns natural talking into a script, a scene or an editing request | `POST /v2/dictate` | [lib/dictate.ts](lib/dictate.ts) |
| **Voice Agents** | Plays the other character in a live spoken rehearsal | Agents call over WebSocket | [lib/rehearse.ts](lib/rehearse.ts), [app/rehearse/line.ts](app/rehearse/line.ts) |
| **Managed Agents** | Runs the Access agent, which checks a video for people who can't hear or see it and calls tools in your browser to fix it | `POST /v1/responses`, `/v1/conversations/{id}/tool-results` | [lib/agents.ts](lib/agents.ts), [lib/access.ts](lib/access.ts) |
| **Cowork** | Uses Prabhav as a connector: ask in a chat, and it checks, mends and translates captions, or gives a link that opens your video in the Access agent | Cowork calls our MCP server at `/api/mcp` | [lib/connector.ts](lib/connector.ts), [app/api/mcp/route.ts](app/api/mcp/route.ts) |
| **Mayura / Sarvam Translate** | Puts captions into 12 more languages, and checks captions in English letters | `POST /translate`, `/transliterate` | [lib/letters.ts](lib/letters.ts) |
| **Content Studio** (voice cloning) | Speaks your video in your own voice, once you have given permission aloud | `POST /voices/clone` | [lib/voice.ts](lib/voice.ts) |

Requests to Sarvam's models go through one function, `call`, in [lib/sarvam.ts](lib/sarvam.ts). Managed Agents has its own address and its own small client, [lib/agents.ts](lib/agents.ts). To see them all:

```bash
git grep -nE '(call|talk)\(["`]/|path: "/v' lib
```

### Connect your own agent

Any agent that supports the Model Context Protocol can use Prabhav, with no key and no account. The address is `https://prabhav-studio.vercel.app/api/mcp`, and [Connect your agent](https://prabhav-studio.vercel.app/agents) has the steps for Cowork, Claude, Codex, Cursor, VS Code and others. The [home page](https://prabhav-studio.vercel.app/#agents) has a working example, with voices you can play.

Your agent can check and translate captions, find an Indian voice and let you hear it, direct a line for Sarvam's latest TTS model with a page where you can listen to it, and open the right tool with your request filled in. A video never goes through the agent. [Every tool](docs/GUIDE.md#connector-prabhav-inside-your-own-agent).

Agents can also find it by themselves, from [a skills index](https://prabhav-studio.vercel.app/.well-known/agent-skills/index.json), [an MCP server card](https://prabhav-studio.vercel.app/.well-known/mcp/server-card.json), [an AI catalog](https://prabhav-studio.vercel.app/.well-known/ai-catalog.json) and [llms.txt](https://prabhav-studio.vercel.app/llms.txt). Most of these formats are still drafts, so not every agent looks for them.

### Skills library

[24 skills](skills/README.md) teach an agent to work well with Indian languages: directing emotion, choosing a voice, performing Telugu, writing dialogue and dialects, re-voicing, captions, voice cloning with consent, audio description, costs and more. They use the open [Agent Skills](https://agentskills.io) format. Three come with scripts an agent can run: one performs a line, one checks captions and one checks a script before it is spoken.

We test them. A chat model picked the right skill for 45 requests, asked three times each, every time. On eight tasks it met 48 of 69 checks without the skill and 68 of 69 with it. We wrote those checks from what the skills teach, so they show that the advice is followed, not that it is the last word. [The requests](evals/skills.json) and [the tasks](evals/skill-work.ts) are here to run again.

```bash
npx skills add LuckysHorizon/prabhav
```

You can [read them on the site](https://prabhav-studio.vercel.app/skills) too. They build on [Sarvam's official skills](https://github.com/sarvamai/skills) and aren't an official Sarvam product.

### Use Prabhav from Cowork

1. In Cowork, open **Connectors** and press **Add Custom MCP**.
2. Name it Prabhav, enter `https://prabhav-studio.vercel.app/api/mcp`, and choose **No sign-in**.
3. In a chat, ask *"Use Prabhav to check these captions for someone who is deaf, then translate them to Telugu"* and paste your captions. If Cowork offers Prabhav with a **Use** button, press it.

If the form says it couldn't save, look under **Manage Connectors** before trying again. It showed that error in our test and had saved it anyway. Your video never goes to Cowork through Prabhav. [More about the connector](docs/GUIDE.md#connector-prabhav-inside-your-own-agent).

### How we push the latest TTS model

**Hear every voice before you choose it.** Every tool that offers a choice of voices has a preview of each one, recorded once, so listening is free.

**Telugu, measured again in December 2026.** Telugu lines sounded weak, so we recorded them in 12 voices and measured how much pitch and loudness moved. Our first choice for men was a Tamil voice, and it moved least of all the men. Plain sadness was the flattest feeling in nearly every voice. Changing `temperature` made no real difference, but a sigh or a sob often did. So Telugu now starts with its own voices, sad lines begin with a sigh, and a flat emotional recording is made once more. These are small samples, and movement isn't the same as beauty. [The numbers](skills/direct-emotion/references/measuring-life.md).

We are testing it as beta users, so Prabhav is built to find its range.

- **Emotion is chosen line by line,** by a writer, the agent or you. Eight moods and three paces can be directed.
- **Feelings are recorded together, and whispers alone.** Joining separate clips made the pitch jump, as if two people were speaking. A whisper is the exception: by its second sentence the voice starts talking again, so each whispered sentence is recorded on its own and joined. It has no pitch to jump.
- **Cold isn't angry.** Played as anger, quiet threats came out about five semitones higher than plain speech. Now they are said low and slow, and only the last words harden.
- **Louds and quiets are put back.** The model makes everything but a whisper about equally loud. We lift whispers so a phone can play them, and lower the lines around a shout.
- **Voice messages use only what the model really performs.** We tried many feeling tags. Seven work (happy, sad, angry, fear, confused, whisper and shout), and so do three sounds: a laugh, a sob and a sigh. The rest were read aloud as words, so Voice message never sends them. A copied voice reads every tag aloud, so it keeps the mood its owner recorded in.
- **Weak takes are caught by code.** We measure how much the pitch and loudness move, and whether a whisper is still a whisper. In Dialogue, a weak take is recorded once more and the better one is kept.
- **It doesn't stop when the model is busy.** The same speaker carries on with Bulbul, the public model.

## What you can make

Pick a card to open that part of the app.

<table>
<tr>
<td width="33%" valign="middle"><a href="https://prabhav-studio.vercel.app/message"><img src="docs/cards/19.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app/message"><b>New: send a voice message that means it</b></a><br>Write it the way you text, with emoji, even Telugu or Hindi in English letters. Sarvam reads the feeling of each sentence, and the voice you choose says it that way: loving, sad, whispered, with a laugh. Change any feeling, then send it with WhatsApp, Telegram or Gmail, or download it. It can be your own voice, once you have given permission aloud.</td>
</tr>
<tr>
<td width="33%" valign="middle"><a href="https://prabhav-studio.vercel.app/agents"><img src="docs/cards/18.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app/agents"><b>New: connect your own agent, and give it 24 skills</b></a><br>Add one address to Cowork, Claude, Cursor or another agent. It checks captions, finds a voice you can hear first, and directs a line for you. No key and no account.</td>
</tr>
<tr>
<td width="33%" valign="middle"><a href="https://prabhav-studio.vercel.app"><img src="docs/cards/17.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app"><b>New: a voice agent that works the whole app for you</b></a><br>Press <b>Talk to Saathi</b> on any page, then speak in your own language: "Write a scene where two brothers meet after ten years", "Cut the pauses and give it a Hindi voice", "Open my second video". It opens the tool, chooses, types and presses while you watch, and answers aloud. It asks before anything that can't be undone. On a phone, the button appears once you scroll past the opening.</td>
</tr>
<tr>
<td width="33%" valign="middle"><a href="https://prabhav-studio.vercel.app/access"><img src="docs/cards/15.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app/access"><b>New: an agent that opens your video to everyone</b></a><br>Tell it who the video is for: "My grandmother can't hear. Add Telugu captions." It listens, looks, measures flashing, says plainly what is missing, and makes a new copy with captions, spoken descriptions or both. Your video stays on your device. The agent only sees words, numbers and what Prabhav tells it.</td>
</tr>
<tr>
<td width="33%" valign="middle"><a href="#use-prabhav-from-cowork"><img src="docs/cards/16.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="#use-prabhav-from-cowork"><b>New: use Prabhav from Sarvam's Cowork</b></a><br>Add Prabhav as a connector, then ask in a Cowork chat. It finds captions that are too fast to read, fixes their timing, and translates them into any of 23 languages. It can also give you a link that opens your video in the Access agent.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/saathi"><img src="docs/cards/14.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app/saathi"><b>Do it all by talking, with Saathi</b></a><br>Two taps the first time, then only your voice. Show Saathi your videos folder once, and say what you want in any of 11 languages: "Open the second one", "Describe it", "Is my face in the frame?", "Make line two shorter", "Save it". Made for people who can't see the screen, and handy for anyone whose hands are busy. You can let your own screen reader speak instead, or type.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/describe"><img src="docs/cards/13.jpg" alt="" width="100%"></a></td>
<td colspan="2" valign="middle"><a href="https://prabhav-studio.vercel.app/describe"><b>Hear what your video shows</b></a><br>A voice describes the picture in the pauses, in any of 11 languages. It is for blind and low-vision viewers, for blind creators checking their own shots, and for anyone cooking, driving or listening with the screen off. Check and change every line, then download the video, the text or a description file.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/editor"><img src="docs/cards/01.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/editor"><b>Edit by asking</b></a><br>Say what you want changed. An agent makes the cuts, captions and voices on a real timeline.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/shorts#long"><img src="docs/cards/02.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/shorts#long"><b>One long video, several Shorts</b></a><br>Sarvam listens to a talk and picks up to five moments that stand on their own.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/rehearse"><img src="docs/cards/03.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/rehearse"><b>A partner to rehearse with</b></a><br>Say your line aloud, and an AI scene partner answers in character.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/studio"><img src="docs/cards/04.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/studio"><b>Film dialogue, performed</b></a><br>Describe a scene and hear three original takes. Push them until one lands.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/revoice"><img src="docs/cards/05.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/revoice"><b>The same video, another language</b></a><br>Re-voice a video of up to 90 seconds in 11 languages, with one or two people talking.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/#voice"><img src="docs/cards/06.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/#voice"><b>Your own voice</b></a><br>Lend it for ten seconds, and it performs every line you write.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/editor"><img src="docs/cards/07.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/editor"><b>Captions in 23 languages</b></a><br>Timed to every word, in six styles and 13 open-source fonts, or in English letters.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/shorts"><img src="docs/cards/08.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/shorts"><b>Clips into a Short</b></a><br>Drop in your clips. Prabhav writes the words, voices them and cuts to the voice.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/editor"><img src="docs/cards/09.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/editor"><b>Direct every line</b></a><br>Eight moods and three paces, one line at a time.</td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/studio"><img src="docs/cards/10.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/studio"><b>Scan a script page</b></a><br>A photo or PDF of a script becomes a scene you can hear.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/studio"><img src="docs/cards/11.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/studio"><b>Speak instead of typing</b></a><br>Talk the way you do. The “um”s are left out, and what you meant stays.</td>
<td width="33%" valign="top"><a href="https://prabhav-studio.vercel.app/studio"><img src="docs/cards/12.jpg" alt="" width="100%"></a><br><a href="https://prabhav-studio.vercel.app/studio"><b>A pitch video</b></a><br>Turn your best take into a short film card, ready to send.</td>
</tr>
</table>

<img src="docs/direct.jpg" alt="Directing a dub in the editor: one Telugu line picked on the timeline, with its words, eight moods and three speeds to choose from on the right" width="820">

- **Read captions in English letters.** Telugu, Hindi or Tamil the way people type it in a chat: "okasari randi, taagi chudandi".
- **Edit by hand, too.** Frame-by-frame timecode, trim to the playhead, snapping, a sound meter, tracks you can mute or hide, panels you can resize, and keyboard shortcuts. On a phone, the tools open under the picture.
- **Pick a style.** Six caption styles, three looks, keyframes and transitions, all on a timeline you can edit by hand.

<img src="docs/short.png" alt="The Shorts studio's storyboard: a finished tea stall Short beside its shots, lines and captions" width="820">

**[Read the full guide](docs/GUIDE.md)** for how each studio works, step by step.

## Who it is for

| If you are | You can |
|---|---|
| **A creator of Shorts or Reels** | Film once and post in several languages, with captions people can read even without knowing the script |
| **A small business owner** | Turn a few phone clips and three sentences into a Short with a local voice |
| **A teacher or trainer** | Give a lesson or demo of up to 90 seconds a new voice in another language |
| **A film writer, director or actor** | Hear a scene performed before anyone is on set, and pitch it with a short video |
| **An ad writer or audio storyteller** | Compare the same line whispered, cold or shouted, and keep the take that works |
| **A blind or low-vision creator** | Ask whether your face is in frame or the shot is too dark, and hear the answer. The page is built for a keyboard and a screen reader |
| **Anyone whose viewers can't see the screen** | Add a spoken description, and get a short text to use as the post's alt text |
| **Anyone writing to someone who can't see or read the screen** | Send a voice message that carries the feeling, not only the words |
| **Someone who can't speak, or prefers not to** | Do every step by typing and tapping, and let a voice perform your words |

## Languages

**22 Indian languages and English.** That is every language Sarvam covers.

| | Languages | How far they are checked |
|---|---|---|
| **Voices, scripts and captions** | Telugu, Hindi, Tamil, Indian English | Native speakers. The ones we test with most |
| **Voices, scripts and captions** | Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia | Native speakers and speech tools |
| **Captions only** | Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi, Urdu | Native speakers |
| **Captions in English letters** | Any of the 10 Indian languages above that our voices speak | Every word compared with its original script |
| **Understood in your videos** | The 23 languages Saaras hears | Sarvam's own model |

Native speakers have tried Prabhav in all of them. Captions are still translated by a model, so read them once before you publish. If something reads wrong in your language, [you can help](CONTRIBUTING.md).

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

## Five rules it follows

- **Your video stays with you.** It is edited and exported in your browser. Only its sound and words go to Sarvam, and small stills when you make a Short or have a video described.
- **A voice needs its owner.** Permission is read aloud and checked by Saaras. A voice taken from a video must match the person giving it, and every finished video says the voice is AI.
- **One busy model stops nothing.** When the writing model is overloaded, the same model without its fast lane takes over at once, then a newer one.
- **Models suggest, code checks.** The agent can only pick from a fixed list of steps, and one press undoes them all.
- **Nothing is spent by surprise.** Each request reserves its cost first, and stops at the limits for a device, a network and the whole app.

[Safety, privacy and cost in detail](docs/GUIDE.md#safety-privacy-and-cost)

## What we measured

The [cost section on the home page](https://prabhav-studio.vercel.app/#costs) shows one task per tool. Expand a row to see how it saves API calls. [Cost examples](lib/tool-costs.ts) distinguish local work, measured samples and estimates for individual steps. These figures describe shared API spending, not user fees or guaranteed minimum prices.

From our own test runs on a laptop. Your times will vary with the connection and the length of the video.

| Task | Time | Sarvam cost |
|---|---|---|
| Write a scene in Dialogue | About 4 seconds | About ₹0.21 |
| Make a Short, from click to video | About 10 seconds | About ₹0.71 to ₹1.00 |
| Find the Shorts in a 2-minute talk | About 14 seconds | About ₹1.10 to listen |
| Say a message of two or three sentences | 2 to 4 seconds | ₹0.17 to ₹0.60 |
| Re-voice a 13-second video | About 6 seconds | ₹0.45 to ₹0.55 |
| Describe a 13-second video | About 11 to 15 seconds | About ₹0.56 |
| Ask the voice agent on the home page to change the sample video to Tamil | About 15 seconds | About ₹0.95, of which ₹0.45 is the agent |
| Check a 13-second video with the Access agent and add Telugu captions | About 20 seconds | About ₹0.50 |
| Ask one question about a shot | About 1 second | About ₹0.04 |
| Export a 27-second video | 6 seconds | Free, on your device |

We also timed these:

- **An agent request with five changes:** about 3 seconds
- **Speaking a 12-second video in three languages, in one voice:** about 7 seconds
- **Checking a voice before copying it:** about 7 seconds
- **From the first tap in Saathi to a described 13-second video:** about 20 seconds, with speaking

**How precise are the captions?** We wrote a script in 11 languages, had stock voices speak it (230 seconds in all), and compared what Saaras heard with the script.

| Caption check | Result |
|---|---|
| Words right | 97.5% of 527 |
| Letters right | 99.6% |
| Starts less than one film frame from the sound | 49 of 51. The other two were 0.6 and 0.9 seconds off |

This is clean speech from AI voices, so expect more mistakes with real footage and background noise. `node evals/captions.ts` scores the saved recordings again for free, and [the results for each language](https://prabhav-studio.vercel.app/#tested) are on the home page.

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
| `SARVAM_AGENTS_KEY`, `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID`, `SARVAM_AGENT_ID` | No | For rehearsals, from an agent made in [Sarvam's dashboard](https://indus.sarvam.ai/samvaad). Without them, that page says it opens soon |
| `TOTAL_BUDGET_INR` | No | The most the app may ever spend, in rupees. 500 if left out |
| `SPENDING_LIMITS` | No | `off` lifts the total and the daily shares. The connector keeps its own |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | On a public site | Shared counters for the limits (Upstash Redis). Without them a public site stays closed |

### Commands

| Command | What it does |
|---|---|
| `pnpm test` | Checks the core logic. Free, and doesn't call Sarvam |
| `pnpm access-agent` | Puts the Access agent on your Sarvam account. Run it once, and again after changing `lib/access.ts` |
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

Next.js, React and TypeScript, hosted on Vercel. Videos are made in the browser with [Mediabunny](https://mediabunny.dev), and [MediaPipe](https://github.com/google-ai-edge/mediapipe) finds the person for the Poster look, served from our own site. The home page moves with [GSAP](https://gsap.com), and holds still for people who ask for less motion. Type is set in [Anek](https://github.com/EkType/Anek), an open-source family that covers all ten scripts used here. The orb and the moving waveform of the voice agent are drawn in our own code, after ideas from [ElevenLabs UI](https://github.com/elevenlabs/ui) and OrbUI, both MIT licensed.

```text
app/
  page.tsx, stage.tsx   the home page and its opening
  editor/               timeline, captions, voices, agent and export
  shorts/               clips, templates and storyboard
  film/, demo/          the launch film, the demo and their player
  message/              a written message, said with feeling
  revoice/              a new voice for a finished video
  describe/             a voice that says what a video shows, and questions about a shot
  access/               the agent that checks a video, and its tools in the browser
  saathi/               the voice guide: one button, spoken requests and its phrases
  voice/                the voice agent on every page: its eyes, its hands and its bar
  studio/               dialogue: scene, questions, takes, pitch video
  places.ts, ways.tsx   the list of tools, the menu and Help
  tours.ts, tour.tsx    the walkthrough of each tool
  looks/                titles, captions and transitions, drawn in the browser
  api/                  server routes, the only code that talks to Sarvam
lib/                    writing, voices, permission checks, limits
tests/                  run without calling Sarvam
evals/                  15 test scenes for the writing
public/                 samples, the launch film, home page recordings and pictures
```

The server routes are listed in [the guide](docs/GUIDE.md#server-routes).

## Testing

`pnpm test` runs 263 tests without calling Sarvam. The [live voice checks](#verify-the-voice-pipeline) run separately.

| What is covered | Tests |
|---|---|
| Direction, A/B playback data, character rules, dub timing and recorded narration | [director](tests/director.test.ts), [audition](tests/audition.test.ts), [character](tests/character.test.ts), [performance](tests/performance.test.ts), [narration](tests/narration.test.ts) |
| Lines, voices, permission and signatures | [core](tests/core.test.ts), [same](tests/same.test.ts) |
| Timeline edits, versions, takes and the agent's steps | [editor](tests/editor.test.ts), [agent](tests/agent.test.ts) |
| Voice messages: feelings, languages, permission and the check that listens back | [message](tests/message.test.ts) |
| Fitting speech to a video, scripts and captions in English letters | [revoice](tests/revoice.test.ts), [script](tests/script.test.ts), [letters](tests/letters.test.ts) |
| How loud a finished video is, and that its peaks never crackle | [loud](tests/loud.test.ts) |
| Finding pauses, placing descriptions and holding the picture | [describe](tests/describe.test.ts) |
| What the Access agent may claim, counting flashes, and caption times when the picture waits | [access](tests/access.test.ts) |
| Reading and mending caption files, and the connector for other agents | [connector](tests/connector.test.ts) |
| What Saathi may do with a request, and its phrases in 11 languages | [saathi](tests/saathi.test.ts) |
| Which steps the voice agent may take, and what needs a yes first | [pilot](tests/pilot.test.ts) |
| When hands-free Saathi starts and stops listening, and what counts as "yes" | [handsfree](tests/handsfree.test.ts) |
| Shorts, moments in a long video, rehearsals, regional speech and the home page | [shorts](tests/shorts.test.ts), [moments](tests/moments.test.ts), [rehearse](tests/rehearse.test.ts), [places](tests/places.test.ts), [hero](tests/hero.test.ts) |
| The menu, Help search and the walkthrough of each tool | [ways](tests/ways.test.ts) |
| Spending limits, with many requests at the same moment | [limits](tests/limits.test.ts) |
| Moving to a stand-in model when one is overloaded | [busy](tests/busy.test.ts) |

We also run new editor features in a real browser, at computer and phone sizes. That run looks for errors, sideways scrolling and accessibility problems with [axe](https://github.com/dequelabs/axe-core). `pnpm eval` writes lines for 15 test scenes, so a change to the writing can be compared.

## Accessibility

The target is WCAG 2.2 AA: full keyboard use, screen reader support, correct language on every line, text for all audio, no sound without a tap, and reduced motion.

[Saathi](https://prabhav-studio.vercel.app/saathi) is a way through Describe without looking at all: one button as big as the screen, spoken answers, and no need to keep tapping. It asks before it removes a line or replaces a video you haven't saved, and "stop" works at any moment. It never talks over your screen reader if you choose that voice; it then listens only when you tap, so that it doesn't hear the screen reader.

The walkthroughs work by keyboard, close with Escape and hold still if you ask for reduced motion. In Saathi, the walkthrough is spoken in your language while its cards show, answers to "next" and "skip", and never moves your focus.

On the page, the lettering follows the delivery. A whisper is thin and narrow, and a shout is wide and heavy. The delivery is always written in words too.

## Known limits

- Re-voicing doesn't change lip movements. It suits narration, demos and lessons better than close-ups.
- Everything was tested with Sarvam's own voices. A copied voice hasn't been tried with a real person's recording yet.
- Voice messages were tested with 11 messages of our own, in Telugu, Hindi, Tamil, Bengali, Marathi and English, and with a stock voice in place of a real person's own. No native speaker has judged them, no blind person has tried the page, and sending from a real phone to WhatsApp still needs a check. On a computer the file is saved and you attach it yourself.
- Rehearsals were tested in Hindi, Telugu and Tamil with recorded AI voices as the actor. The other languages, and real actors, still need a check. The partner hangs up after a few quiet seconds.
- Descriptions are written by a model from stills, so they can miss something quick or get a detail wrong. A second pass checks each line and marks the ones it doubts. No blind person has tried this part yet, and we would like to hear from anyone who does.
- The Access agent checks captions, spoken descriptions and flashing, and nothing else. It isn't a certificate or a legal check. It was tested on short drawn videos, with requests in English and Hindi. It can't remove flashing, and it doesn't make sign language, which needs a Deaf signer. Its flash count covers brightness, not flashes of deep red. Nobody who is blind or Deaf has tried it yet.
- The Cowork connector was tested in one chat, with two Hindi captions translated to Telugu. It works on caption text only, so it can't tell whether captions match the sound.
- Saathi was tested with a recorded AI voice in Hindi and typed English requests. Its phrases were translated by a model and not yet checked by native speakers. It needs a try by blind people, with TalkBack and VoiceOver, and on real phones. Hands-free listening was tested in Chrome on a computer with recorded AI voices, not yet with a real microphone and loudspeaker in a room.
- The voice agent was tested with recorded AI voices and typed requests, in English, Hindi and Telugu, on the sample video and practice clips. Real microphones, loudspeakers and phones still need a check. It works the page as it finds it, so an unusual request can take a wrong turn: say "stop", and undo it in the editor.
- Browsers want a real tap before a page may use the microphone or see a folder, so the first visit takes two taps. Chrome and Edge can remember the folder. On iPhones and in Firefox, several videos are chosen at once on each visit instead, and iPhones need a tap to save. Sharing a video to it from a gallery works on Android only, after adding Saathi to the home screen.
- Long video to Shorts was tested on a drawn 2-minute talk. Its framing of real speakers, and videos longer than 15 minutes, still need a full check.
- Titles in the editor aren't translated when you make another language. If you cut the video afterwards, make the other languages again.
- The walkthroughs and Help are in English only, and haven't been tried with a screen reader yet.
- We test in Chromium on a computer, at phone sizes too. Safari, Firefox and real phones still need a full check.

## Progress

**Done**

- [x] **Editor:** timeline, keyframes, an agent, six caption styles, 13 fonts and three looks
- [x] **Direct a line:** eight moods, three paces, new words, and takes to compare
- [x] **Voices:** 11 languages, and your own voice with recorded permission
- [x] **Captions:** English letters, and 12 languages the voices don't speak yet
- [x] **Languages:** all 23 checked by native speakers
- [x] **Scripts:** pasted, written for you, or spoken with Sarvam Dictate
- [x] **Rehearsal partner:** a live scene with an AI partner, in the language you act in
- [x] **Access agent:** checks who a video leaves out, and fixes it with your say
- [x] **Cowork connector:** check, mend and translate captions from a Cowork chat
- [x] **Voice agent:** works every tool from any page, by voice or typing
- [x] **Voice message:** your words with a feeling for each sentence, ready for WhatsApp, Telegram or Gmail
- [x] **Saathi:** a voice guide for making a described video without looking
- [x] **Describe:** what a video shows, spoken in its pauses, and answers about a shot
- [x] **Long video to Shorts:** up to five moments, framed, captioned, and in another language if you like
- [x] **Shorts and Re-voice:** clips to a finished Short, and a video to another language
- [x] **Dialogue:** typed, spoken or scanned scenes, regional speech, saved scenes and pitch videos
- [x] **Limits:** a ₹500 total budget, daily shares and bot checks
- [x] **First visit:** one menu, Help, and a walkthrough in every tool
- [x] **Demo:** a film of the real app
- [x] **Live:** the site is open to everyone

## Licence and contributing

The code is under the [Apache License 2.0](LICENSE). You can use, change and build on it. [CONTRIBUTING.md](CONTRIBUTING.md) says where help matters most, and [NOTICE](NOTICE) lists the work this builds on.

## Author

Built by [LuckysHorizon](https://github.com/LuckysHorizon) for the Sarvam Year-End Hackathon. Found a problem or have an idea? [Open an issue](https://github.com/LuckysHorizon/prabhav/issues).
