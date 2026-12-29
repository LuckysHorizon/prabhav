# Prabhav, studio by studio

How each part works, in detail. For the short version, start with the [README](../README.md).

- [Your first visit](#your-first-visit)
- [The editor: a timeline, and an agent that edits it](#the-editor-a-timeline-and-an-agent-that-edits-it)
- [Direct every line](#direct-every-line)
- [Your own voice, in every language](#your-own-voice-in-every-language)
- [Shorts: clips and a template in, a finished video out](#shorts-clips-and-a-template-in-a-finished-video-out)
- [Voice message: your words, said the way you mean them](#voice-message-your-words-said-the-way-you-mean-them)
- [Re-voice: the same video, another language](#re-voice-the-same-video-another-language)
- [Describe: hear what a video shows](#describe-hear-what-a-video-shows)
- [Voice agent: say it, and watch it happen](#voice-agent-say-it-and-watch-it-happen)
- [Saathi: the same, by talking](#saathi-the-same-by-talking)
- [Access agent: open a video to everyone](#access-agent-open-a-video-to-everyone)
- [Connector: Prabhav inside your own agent](#connector-prabhav-inside-your-own-agent)
- [Dialogue: describe a scene, hear it performed](#dialogue-describe-a-scene-hear-it-performed)
- [Safety, privacy and cost](#safety-privacy-and-cost)
- [Server routes](#server-routes)

## Your first visit

Each tool shows you around the first time you open it. A cursor moves to one part at a time, and a card says what it does. **Next** and **Back** move through the cards, as do the arrow keys. **Skip** or Escape closes them, and they don't start by themselves again in that browser.

- **The editor has two parts.** With no video open, one card shows how to add one. When the first clip is in, the rest covers the agent, the panels, playback, the timeline and Export.
- **Saathi's cards don't get in the way.** They take no taps except on their own buttons and never move the focus, because the people Saathi is for may not see them. Using Saathi closes them.
- **Help** is beside the menu on every tool. It has the first steps, what to know before you start, and quick answers you can search. **Show me around** plays the walkthrough again.
- **The sample is safe to try.** **Try our sample** on the home page turns a clip into a finished video on the Make my video page. A project you already have in the editor is left as it is.
- **What next?** appears under a finished video of up to 90 seconds. It hands the file to another tool inside your browser.

The steps are in [app/tours.ts](../app/tours.ts), and the menu and quick answers are in [app/places.ts](../app/places.ts).

## The editor: a timeline, and an agent that edits it

<img src="editor.jpg" alt="The video editor while the agent works: named cursors called Cutter, Captioner and Stylist move over the picture and the timeline, two stretches are marked in red to be cut, and the list of edits is on the right" width="820">

Add videos, photos and sound, and edit them on a timeline: cut, trim, split, reorder, change speed, layer pictures, and animate anything with keyframes. Or tell the agent what you want, by voice or text, in any language.

Right-click anything on the timeline to split, trim, duplicate, mute or delete it. On a phone, press and hold. Not sure where something is? Press **Ctrl K** and type it, such as "split" or "wide". Anything that isn't an action can be sent to the agent from the same box. Press **?** for the keyboard shortcuts. The common ones: **Space** plays, **S** splits, **Q** and **W** trim the start or end to the playhead, **N** turns snapping on or off, and the arrow keys move by a frame or to the next cut. Drag a file from the media panel to the timeline to place it. Hold Ctrl and scroll to zoom.

**The agent works on the same timeline you do.** For "cut the pauses, voice it in Telugu and make it punchy":

1. **Read.** It gets a short list of your clips, their times and the words said in them. It never sees the picture.
2. **Plan.** It answers with steps from a fixed list of 16, such as cut, title, captions, voice or direct. Each one is checked before it runs.
3. **Edit.** Your browser makes the changes and ticks off each step. One press undoes all of them.

You can watch it happen. Four named cursors, Cutter, Captioner, Voice artist and Stylist, each show one kind of edit: cuts are marked before they close up, captions and voices land one by one, and a new look wipes across the picture. They show a single plan being carried out, and not four separate AI models. If your device is set to reduce motion, you get the list without the cursors.

If a request depends on what is said, it listens first. When a clip moves or gets shorter, its captions and voices move with it.

<details>
<summary><b>Captions: from the voice or from a script, in six styles</b></summary>

**Captions start one of two ways:**

- **From the video's voice.** Saaras v4, Sarvam's newest speech model, times every word. You can give it names to spell right, and "uh" and "um" are left out. Only the sound is sent.
- **From a script,** for videos with no speech. Paste your own, or describe the video and have one written to its length. An AI voice can read it, and each caption follows the moment its words are really said. While you speak, a small sun moves with your voice, and it tells you if nothing is being heard. You can also just speak your script: Sarvam Dictate keeps what you meant ("we open at six, no sorry, five" becomes "We open at 5"), and your exact words are one tap away.

**Lines that break where a reader would.** A caption doesn't split a word from the small word that belongs to it, such as "घर" and "में". It stays up for at least five sixths of a second, ends when the picture changes, and never flickers off for a moment between two lines. These follow the published subtitle guides of [Netflix](https://partnerhelp.netflixstudios.com/hc/en-us/articles/360051554394) and the [BBC](https://www.bbc.co.uk/accessibility/forproducts/guides/subtitles/).

**Read and fix.** Every caption is in one list. Choose a time to see it on the video, correct a word, and its timing stays. A line that is too fast to read says so. **Download subtitles (.srt)** saves a file for YouTube or another editor.

**Captions in the letters your viewers read.** Many people understand a language but can't read its script. Choose **English letters**, and Telugu, Hindi or Tamil speech gets captions the way people type in a chat: "okasari randi, taagi chudandi". The consonants of every word are checked against the original script, so a different word can't slip in, and each word keeps its moment.

**Every choice is a picture of your own video.** Caption styles, looks, colours and transitions are drawn on your first clip, and transitions play when you point at one. Stock voices can be heard before you choose. The main button stays at the bottom of its panel, on a phone too.

**Twelve more caption languages:** Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi and Urdu, by Sarvam Translate. Urdu and Kashmiri are laid out from right to left, Santali is written in Ol Chiki and Manipuri in Meetei Mayek. Sindhi is written in Devanagari. Native speakers have checked these.

Together that is every language Sarvam covers: Prabhav understands speech in 23, speaks 11 and writes captions in all 23.

You can also pick the font by eye. Each of 13 open-source typefaces, among them Poppins, Montserrat, Hind, Mukta, Baloo, Noto Sans and Tiro, shows its own name in your language, and only the ones that have your letters are listed. Then pick one of six caption styles, drawn with your own words on your own video: Highlight, Label, Pop, Ribbon, Cinema and Signboard. Telugu is set in Ramabhadra, Baloo Tammudu 2 and Noto Serif Telugu, and every style works in all 23 languages.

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

<img src="direct.jpg" alt="Directing a dub: four Telugu lines listed on the left, one of them shouted, with moods, pace and earlier takes to choose from on the right" width="820">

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

<img src="short.png" alt="The Shorts studio's storyboard: a finished tea stall Short beside its shots, lines and captions" width="820">

Creators of Shorts and Reels need a voice that sounds real, and hours of cutting. In the Shorts studio you add up to 12 clips, pick a template and say what the video is about.

1. **Look.** Your browser goes through each clip, finds its cuts and its clearest moments, and makes small numbered stills.
2. **Write.** A model that can see the stills picks a shot for each part of the template and writes what the voice says, in any of the 11 languages.
3. **Check.** A second pass compares every name, number, time and price with what you said, and corrects the line if it doesn't match. Clock times such as 4:30 are given to the model in words, because models often get them wrong.
4. **Perform.** The whole Short is one recording, so it sounds like one person telling it.
5. **Cut.** The cuts follow the voice: each part starts when its line does. Captions wait in the pauses.

You can change a shot, the words on screen or the voice, or ask for different words. Then download the Short, save its captions as an .srt file, or open it in the editor.

**Every video is as loud as the ones around it.** Each export, from any studio, is measured the way broadcasters do it (ITU-R BS.1770) and set to about −14 LUFS, with peaks kept under −1 dB so nothing crackles. Quiet voices come up and loud ones come down, without anything to set.

<details>
<summary><b>Templates, and what a Short costs</b></summary>

**Templates.** Five are built in: hook and twist, film pitch, three things, local business, and before and after. You can write your own, one part on each line. Or bring a video whose pace you like: Prabhav copies only when it cuts, never its pictures, words or sound.

In our tests a Short took about 10 seconds from click to video. Writing cost ₹0.11 to ₹0.15 and the voice about ₹0.60 to ₹0.85. The four sample clips in [public/samples](../public/samples) were drawn for this project, and the tea stall in them is made up.

</details>

### One long video, several Shorts

Bring a talk, a podcast or a lesson. The video stays on your device, and only the sound of the part you choose goes to Sarvam, up to 15 minutes at a time.

1. **Listen.** Saaras writes down every sentence with its times. The price is shown before it starts, and what was heard is kept for your visit, so trying again doesn't pay twice.
2. **Find.** Token Factory suggests up to eight parts by sentence number. Code makes sure each one is whole sentences, runs 15 to 60 seconds and shares nothing with the others. A title can't use a number nobody said.
3. **Rank.** Prism scores whether each part makes sense alone, opens well, ends well and is worth sharing. The best five are kept, each with the reason it was chosen.
4. **Frame.** Your browser finds the person and centres a tall frame on them. If there is nobody, or people sit too far apart, it shows the whole picture.
5. **Finish.** Start or end a sentence sooner or later, change the title, choose captions in 23 languages or a new voice in 11, then download the Short or open it in the editor.

There is no "viral score", because nobody can honestly promise one.

## Voice message: your words, said the way you mean them

A screen reader says "I miss you" and "the meeting is at four" in the same voice. This tool is for sending the feeling too, to someone who can't see the screen, can't read, or would rather hear you.

1. **Write it the way you text.** Up to 800 characters, typed or spoken, with emoji. Telugu or Hindi in English letters is read as Telugu or Hindi, and written in its own script before it is spoken.
2. **Choose a voice.** Every voice for the language is on the page, each with a free recording to hear. The last choice is your own voice.
3. **Press Make my voice message.** Then send it with WhatsApp, Telegram, Gmail or any app, or download it. On a phone the file goes through the share list. On a computer it is saved, and the app opens for you to attach it.

**How the feeling is found.** A model hosted by Sarvam reads the whole message, emoji included, and gives each sentence one of the feelings Sarvam's latest TTS model can really perform, with a laugh, a sigh or tears only when the words call for it. Plain news stays calm. It may change the punctuation, never a word. You can change the feeling of any sentence, and the pace.

**Checked before you hear it.** Saaras listens to the recording. If words are missing, it is recorded once more, and if they still can't be heard clearly, the page tells you.

**Your own voice.** You read a passage that says you allow it, for your messages. A copied voice keeps the mood you read in, and it can't laugh, whisper or shout on request. A voice lent here can't be used in any other tool, and the page forgets it when you close it.

**What it won't say.** Messages that read as a scam, a threat or harassment are refused. That check is a model's judgement and can be wrong both ways.

No native speaker has judged these readings yet.

## Re-voice: the same video, another language

Bring a video of up to 90 seconds, spoken in any of the 23 languages Saaras understands. Prabhav gives it a new voice in any of 11.

**Your video never leaves your device.** Only its sound and its words go to Sarvam.

1. **Listen.** Saaras writes down what is said and when, word by word. You can correct it, or skip this and type the words yourself.
2. **Carry.** Each line is rewritten in the new language, with about as many words as its moment allows. Words already in the right language are kept as they are.
3. **Perform.** Sarvam's latest TTS model reads the lines in as few recordings as possible, so it sounds like one person.
4. **Fit.** Saaras listens to the new recording to find each line, and your browser puts it where the old one was. A line that is too long loses its long pauses first, then starts a moment early, and only then is said faster, without changing its pitch. If it still doesn't fit, you are told which line to shorten.
5. **Finish.** Your browser adds captions and an "AI voice" label, keeps the original sound between the lines, and makes the MP4 in the shape your video had.

You can change any line, its feeling or the voice, and update the video. Only what changed is recorded again. In our tests a 13-second video took about 6 seconds and cost ₹0.45 to ₹0.55.

**Two people talking?** Choose "Two people" before listening, and each person gets their own voice. Saaras is asked who speaks when. If it is still in the queue after a few seconds, your lines are told apart by how high each one is spoken, which works best for a man and a woman. You can always change who says a line.

**You can take away** the video and its captions as an .srt file, or open the video in the editor to keep working on it.

It doesn't change lip movements yet, so it suits narration, demos and lessons better than close-ups of someone talking.

## Describe: hear what a video shows

Bring a video of up to 90 seconds, with or without speech. A voice says what is on screen, in any of 11 languages. It helps people who can't see the picture, and people who can't look at it right now.

1. **Listen.** Saaras times every word, so the pauses are known. A video with only music or street sounds works too.
2. **Look.** Your browser makes up to 36 small numbered stills. Token Factory writes one short line for each pause: who, what and where, and never a guess about who someone is.
3. **Check.** A second pass compares every line with the stills. It corrects what is wrong, and marks what it isn't sure of so you can decide.
4. **Speak.** Sarvam's latest TTS model reads the lines. The sound of the video gets quieter under them.
5. **Fit.** If a pause is too short, the picture waits until the line is finished. Choose "Pauses only" to keep the length as it was.

**You have the last word.** Change, remove or add any line and update the video. Lines are recorded in groups, so a change records only its group again. Every video says "AI description" while the voice speaks.

**You can take away** the video, the whole script as text, a WebVTT description file, and a few sentences for the alt text of a post.

**Ask about your shot.** Stop anywhere and ask "Is my face in the frame?", "Is it too dark?" or anything else. Up to three stills around that moment are looked at, with their measured brightness, and the answer can be read aloud.

**Made to be used without looking.** Every control has a spoken name and works from the keyboard. Times are said as "1 minute 5 seconds". When a line is removed, the focus moves to the next one, and news is announced as it happens. We checked this with a keyboard, the browser's accessibility tree and axe. We haven't yet checked it with a blind person, or with every screen reader.

## Voice agent: say it, and watch it happen

Press **Talk to Saathi** on any page. After that one tap you can speak, in any of 11 languages, and it stays with you from page to page. You can type to it too.

| You say | It does |
| --- | --- |
| "Change the sample video to Tamil" | Opens Re-voice, adds the sample, chooses Tamil, makes it, and tells you when it is ready |
| "Cut the pauses and give it a Hindi voice" | Hands the wish to the editor's own agent and waits for it |
| "Show my videos", then "open the second one" | Asks for one tap on a folder, then adds the video to the tool you are in |
| "Now open Shorts", with a video you haven't downloaded | Asks first, because leaving would lose it |
| "Stop" | Goes quiet, and stops what the page is making |

**How it works.** The device itself decides when someone is talking, so silence sends nothing. Saaras writes down what was said. A small, fast model gets those words and a list of the buttons, boxes and lists on the page, by the same names a screen reader would use, and answers with a few steps. The browser takes them with a cursor you can follow, waits for the page to finish, looks again, and goes on until the request is done. Bulbul speaks the answer. A new button in the app works without being taught to the agent.

**How it stays safe.** The model can only choose from the controls that are really there, and code checks each step. Deleting, starting over and leaving an unsaved video always wait for your yes, whatever the model thinks. It can't press the buttons that give permission to copy a voice: those are yours. The microphone closes when you leave the tab, when the page records, and after three quiet minutes.

**What keeps it cheap.** It is not a call that runs by the minute. It speaks once at the start and once at the end of a request, short lines it has said before are kept in your browser, and its fixed phrases were recorded once.

## Saathi: the same, by talking

Saathi means companion. It is a voice guide at `/saathi` for people who can't see the screen, or can't look at it.

**How do you add a video without seeing?** The whole screen is one button. Tap anywhere and Saathi says hello. Tap once more and choose the folder where you keep your videos. Saathi reads them out, newest first, and opens the one you ask for: "the second one", "the wedding video", "the newest". It then says what the video shows, so you know that it is the right one. Chrome and Edge can remember the folder for next time. On iPhones and in Firefox you choose one video or several instead.

**The first visit.** After the first tap, Saathi asks which language to speak. Say its name, or just answer in it. It then explains itself in five short steps, with a card for each. It goes on by itself, or say "next", "back", "repeat" or "skip". To hear it again, open Help and choose "Show me around".

**Opening a video by voice.** Say "show my videos". Browsers want one tap before a page may see your own videos, so tap once and choose their folder. Its window shows folders and not videos, so it can look empty. Videos up to two folders deeper are found too. After that, say a number. Before you choose a folder, three practice videos open by voice alone.

**Hands-free.** After those taps your voice is enough.

- **It listens on your device.** The page itself works out when someone is talking. Silence, fans and bumps are never sent. When you stop for a second and a half, only that sentence goes to Sarvam, for about 5 paise.
- **You can cut in.** Start talking and Saathi goes quiet. "Stop" works while it talks, while it works and while a video plays.
- **It remembers the last six things said,** so "make it shorter" or "and what is in the other hand?" work. This stays in the open page and is gone when you close it.
- **It asks first** before it removes a line, or opens another video when yours isn't saved. Only a clear yes goes ahead.
- **It leaves other talk alone.** If it hears people talking to each other, it gives one low note and does nothing. After four in a row, or three quiet minutes, it turns the microphone off and tells you.
- **It is off when the page is out of sight.**

Set "Listens" to "When I tap" to use a tap for each request.

**Then talk.** Tap once, speak after the rising sound, and stop. It hears the silence, so there is no stop button to find. You can say it in your own words:

| You say | Saathi does |
|---|---|
| "Describe my video" | Writes, records and plays the descriptions |
| "What videos do I have?", "More", "Open the second one" | Reads out your videos and opens one |
| "Is my face in the frame?" | Looks at the moment you are at, and answers |
| "Read the lines", "Make line two shorter", "Remove line one", "Add: my sister walks in" | Reads or changes the lines, and makes the video again |
| "Undo" | Takes back the last change |
| "Give me text for a post" | Reads a short summary |
| "Save it" | Downloads the video straight away. On an iPhone, or when Saathi listens only to taps, it asks for one tap first |
| "Speak Tamil", "Say it again", "Help", "Stop" | Does just that |

**From your gallery, on Android.** Open Saathi in Chrome and add it to the home screen. After that, "Saathi" appears when you share a video from another app. The video goes from one app to the other on your phone.

**With your own screen reader.** Set "Who speaks" to "My screen reader". Saathi then sends words and no sound, which also suits braille displays, and listens only when you tap, so that it doesn't hear the screen reader. You can type each request instead of speaking.

**How it stays safe.** A model names one deed from a fixed list, and code checks it. A line that doesn't exist is never changed, a line in the wrong script is refused, and anything unclear is asked again. Nothing speaks before your first tap. While it works you hear a soft tick, and the end is always announced.

Its fixed phrases were recorded once with Bulbul in 11 languages by [scripts/saathi.ts](../scripts/saathi.ts), so hearing them costs nothing.

## Access agent: open a video to everyone

The agent at `/access` checks one video of up to 90 seconds for three people: someone who can't hear it, someone who can't see it, and someone harmed by flashing. Then it fixes what you agree to.

**Say it your way, in any language.** "Check it and tell me what's missing" gives you a report first, and then one question about what to add. "My mother can't see. Make it for her" goes straight to spoken descriptions. You can answer a question with a button or in your own words, stop at any time, and ask for something else afterwards.

**What you get.** A new copy of the video with captions on a dark strip, a voice that describes the picture, or both. A caption file and a text version come with it. Your original isn't changed.

**How it works.** The agent runs on Sarvam's Managed Agents. It has nine tools, and each one runs in your browser, where your video already is: listen, look, look closer, count flashes, update the report, ask you, write captions, record descriptions and make the video. Sarvam's agent decides what to do next and never receives the video. The web, files and code are turned off for it.

**What keeps it honest.** Code checks every request from the agent before a tool runs. The report can't say "Fixed" unless a finished video really has the captions or the descriptions, and it can never say that about flashing. Flashes are counted the way the web's accessibility rules describe: more than three in a second, over at least a quarter of the picture, is a risk.

**If you host it yourself,** run `pnpm access-agent` once. It creates the agent on your Sarvam account, named with a fingerprint of its instructions, so each version of the app finds the agent written for it.

## Connector: Prabhav inside your own agent

Sarvam's Cowork, or any agent that supports the Model Context Protocol (MCP), can use Prabhav at this address. It needs no sign-in. The [README](../README.md#use-prabhav-from-cowork) has the steps for Cowork.

```text
https://prabhav-studio.vercel.app/api/mcp
```

| Tool | What it does | Cost |
|---|---|---|
| `check_captions` | Finds captions that are too fast, too short, too long or overlapping, and returns a mended file. It changes times and splits, never words | Free |
| `translate_captions` | Puts a caption file into any of 23 languages and keeps every time. Up to 120 captions in one go | Uses Sarvam credit, with a small daily limit shared by everyone who uses the connector |
| `find_voice` | Lists the voices for a language, best first, with a link to hear each one | Free |
| `direct_line` | Turns a line and its feelings into tagged text and settings for Sarvam's latest TTS model, with a link where you can hear it. Pressing Play there uses your own daily share | Free |
| `open_tool` | Makes a link to the right tool, and says what to do there | Free |
| `find_skill` | Searches the [skills library](../skills/README.md), or returns a whole skill | Free |
| `open_video_check` | Makes a link that opens the Access agent with your request filled in. You add the video and press Send yourself | Free |

The connector works on text and never receives a video. It can't tell whether captions match what is said, so a person should still watch the video with them. Translated captions go to Sarvam, and Prabhav doesn't keep them.

## Dialogue: describe a scene, hear it performed

A line can look strong on paper and fall flat when spoken. Writers usually find that out late, once an actor is in the room.

It gets harder across languages. Many great lines depend on how words echo each other, and a literal translation keeps the meaning but loses the punch.

1. **Listen.** Describe the scene by voice or text, for example in Telugu mixed with English. Or scan your script: point the camera at up to five pages, or upload, paste or drop photos or a PDF. If a recording can't be written down the first time, send it again without repeating yourself, and choose between the tidied words and your exact ones.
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

**These lists still need native speakers.** Some forms come from published pages, others from general knowledge, and none has been reviewed by a speaker of that dialect yet. If one is wrong, please correct [lib/places.ts](../lib/places.ts).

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

## Rehearse: say your line, and someone answers

Describe a scene, say who you both play, and speak. A take from the Dialogue studio can be brought here with **Rehearse it**.

1. **Set.** Token Factory writes the partner's opening and a first line you could use, in your language.
2. **Call.** The server asks Sarvam's Voice Agents for an address that works once and expires in five minutes. The key never reaches the browser, and your voice goes straight to Sarvam.
3. **Play.** The partner answers what you actually said. You can interrupt, as people do. Say "cut" for a short note on your delivery.
4. **Keep.** Both sides are written down as a script you can copy.

The page ends a scene after 80 seconds, and its whole price is set aside before the call opens. Sarvam may keep a record of the call in the account that owns the agent, and the page says so before you start.

## Safety, privacy and cost

### Cost

- **Every paid request reserves its cost first.** Shared counters stop the whole app at ₹500 in total, one device at ₹12 a day and one network at ₹40 a day, even when many requests arrive at once. The real cost replaces the reserved one afterwards. Costs come from Sarvam's public prices.
- **"Rate limit hit."** That is what the app shows at any of these limits, or when too many requests arrive in a minute. The ₹500 doesn't reset. We raise it with `TOTAL_BUDGET_INR`.
- **The limits can be lifted.** `SPENDING_LIMITS=off` removes the total and the daily shares for people using the site, for example while it's being judged. Spending is still counted, and the connector keeps its own daily share.
- **Reviewers can skip the daily shares.** `pnpm judge-link https://your-site 14` prints a private link that lasts 14 days. The ₹500 total still applies to it.
- **No counters, no spending.** If the counters can't be reached, the public site stops paid work.
- **People, not scripts.** Vercel BotID checks each request without a puzzle.

### Voices

- **In Voice message, a copied voice says what its owner writes.** The permission they read aloud is for their messages, and it works only there.
- **In the dialogue studio and Shorts, a copied voice only says our own lines.** Each line carries a signature, so a person's voice can't be used there to read out other text. Re-voice only uses Sarvam's voices.
- **In the editor, your copied voice says your own words,** so it needs a different permission, read aloud, that names videos and other languages. Permission for one use doesn't work for the other.
- **A voice from a video is copied only for the person in it.** The server compares the permission with the video, and refuses if it hears two people or can't be sure. In our tests with Sarvam's stock voices it refused all 15 comparisons between different people of the same gender, and accepted all 9 of the same person. With heavy noise added it wrongly refused the right person in 3 of 6, who can then read a sample instead. It isn't proof of identity, and it can't tell a live person from a good recording of them.

### Privacy

- **Little is kept.** Scenes and takes stay in your browser, and an actor's voice is gone when you close the page. Videos are made on your device and always say that the voice is AI. For a Short or a described video, small stills go to Sarvam. What you say to Saathi goes there too, and we don't keep the recording. The Access agent's conversation, with the words heard in the video, is held by Sarvam while you work. Prabhav deletes it when you leave the page or open another video. If the browser closes suddenly, it may stay in the Sarvam account that runs the site. For a re-voiced, described or edited video, its sound and words do. The clips and videos themselves don't leave your device. The counters hold amounts against scrambled IDs, never words, sound or IP addresses.

## Server routes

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
| `/api/rehearse` | Sets a scene and opens one call to the scene partner |
| `/api/moments` | Picks the parts of a long video that work as Shorts |
| `/api/revoice/hear`, `/words`, `/voice` | Time the words of a video, carry them to another language, and voice them |
| `/api/describe`, `/api/describe/ask` | Write what a video shows, and answer a question about one moment |
| `/api/saathi` | Works out what a spoken or typed request asks for |
| `/api/access` | Runs one step of the Access agent, and stops or deletes its conversation |
| `/api/mcp` | Offers Prabhav's caption tools to other people's agents |
| `/api/revoice/script` | Writes a script for a video with no speech |
| `/api/voice` | Gives the permission passage, and checks the recording |
| `/api/message` | Reads the feeling of a message, sentence by sentence, or changes it |
| `/api/voice/speak`, `/api/revoice/own` | Perform lines in a lent voice |
| `/api/edit` | Turns an editing request into steps |

Every paid route goes through [lib/gate.ts](../lib/gate.ts), which checks for bots and reserves the cost first.
