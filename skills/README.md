# Prabhav skills library

24 skills that teach an AI agent to work well with Indian languages, voices and video, mostly with [Sarvam](https://www.sarvam.ai). They use the open [Agent Skills](https://agentskills.io) format, so they work in any agent that supports it.

```bash
npx skills add LuckysHorizon/prabhav
```

For one skill, add `--skill direct-emotion`. You can also copy a folder into your agent's skills folder, or [read them on the site](https://prabhav-studio.vercel.app/skills).

For complete SDK code, use [Sarvam's official skills](https://github.com/sarvamai/skills). These build on them: they hold what we learned while making Prabhav, and aren't an official Sarvam product.

## Start here

- [choose-sarvam-tools](choose-sarvam-tools/SKILL.md): Picks the right Sarvam AI product for a job in Indian languages and says how to call it safely: speech to text, dictation, translation, transliteration, text to speech, voice cloning, dubbing, document reading, chat models, scoring, voice agents and managed agents.
- [use-prabhav](use-prabhav/SKILL.md): Uses Prabhav, a free studio for Indian creators, from an agent: checks and mends caption files, translates captions into 23 languages, finds a voice with a preview, writes a directed line for Sarvam's latest TTS model, and makes links that open the right Prabhav tool for a person.

## Performing a voice

- [choose-indian-voice](choose-indian-voice/SKILL.md): Chooses a Sarvam TTS voice for an Indian language and explains accents, voice IDs and how to audition them.
- [clone-voice-with-consent](clone-voice-with-consent/SKILL.md): Copies a person's voice with Sarvam voice cloning only after they have clearly agreed, with a spoken permission, a check that it's the same speaker, labels and deletion.
- [direct-emotion](direct-emotion/SKILL.md): Makes Sarvam's latest TTS model act instead of read: emotion tags, beats, laughs, sighs and sobs, pace and pitch, and how to measure and retry a flat recording.
- [perform-telugu](perform-telugu/SKILL.md): Gets natural, emotional Telugu speech and dialogue from Sarvam's models: native voices, spoken instead of bookish wording, regional verb endings, English words in Telugu script and what makes Telugu lines sound weak.
- [rehearse-with-voice-agent](rehearse-with-voice-agent/SKILL.md): Builds a spoken scene partner or role-play in Indian languages on Sarvam Voice Agents: setting the scene, staying in character, connecting from a browser without exposing the key, and limiting call cost.
- [write-for-the-ear](write-for-the-ear/SKILL.md): Prepares text so an Indian-language TTS voice says it correctly: numbers, prices, dates, phone numbers, abbreviations, brand names, mixed Hindi-English or Telugu-English, punctuation and script.

## Writing

- [rank-with-prism](rank-with-prism/SKILL.md): Chooses the best of many drafts, clips or answers with Sarvam Prism, using named criteria and levels instead of asking a chat model for its opinion.
- [scan-script-pages](scan-script-pages/SKILL.md): Reads photos and PDFs of script pages, handwritten notes and printed scenes in Indian languages with Sarvam Document AI, and turns them into scenes with characters and lines.
- [write-film-dialogue](write-film-dialogue/SKILL.md): Writes punchy, performable dialogue for Indian films, series and reels in Telugu, Hindi, Tamil and other Indian languages: what to ask first, line techniques, drafts, a native edit and ranking.
- [write-indian-dialects](write-indian-dialects/SKILL.md): Writes regional speech instead of textbook language: Telangana, Rayalaseema and other regional forms of Telugu, Hindi, Tamil and more, using matched pairs of everyday and local words.

## Video and sound

- [caption-indian-languages](caption-indian-languages/SKILL.md): Makes captions and subtitle files (.srt, .vtt) that people can really read in Indian scripts: reading speed, line length by visible letters, splitting, timing, fonts and word-by-word highlighting.
- [dictate-clean-text](dictate-clean-text/SKILL.md): Turns the way people talk into clean, finished text with Sarvam Dictate: no ums, no false starts, and only the corrected version.
- [find-short-moments](find-short-moments/SKILL.md): Finds the parts of a long talk, podcast, interview or stream that work on their own as Shorts, using only the transcript, and cuts them at whole sentences.
- [make-a-short](make-a-short/SKILL.md): Plans and writes a vertical Short, reel or status video from someone's clips: hook, structure, words per second, shot lengths, narration, on-screen words and captions in Indian languages.
- [revoice-video](revoice-video/SKILL.md): Gives a talking video a new voice in another Indian language that fits the original timing: transcribing, translating to length, performing in one take, placing lines, stretching sound and keeping the original background.
- [time-spoken-words](time-spoken-words/SKILL.md): Turns speech in 23 Indian languages into words with exact start and end times using Sarvam Saaras, including long recordings, mixed languages, unknown languages, names and separate speakers.
- [translate-captions](translate-captions/SKILL.md): Translates captions and short text between 23 Indian languages, and spells native script in English letters, choosing between Sarvam Translate, a chat model and transliteration.

## Access

- [check-video-access](check-video-access/SKILL.md): Checks whether a video leaves out people who are deaf, blind or harmed by flashing, and says plainly what is missing and what to fix first.
- [describe-video-aloud](describe-video-aloud/SKILL.md): Writes and places audio descriptions so blind and low-vision people can follow a video: what to say, when to say it, how long it can be, and when to pause the picture.
- [design-voice-first](design-voice-first/SKILL.md): Designs apps that work by talking, for people who can't see, can't type or don't read: turn taking, short spoken replies, asking before anything that can't be undone, sleeping when nobody speaks, and low cost.

## Agents and cost

- [control-ai-costs](control-ai-costs/SKILL.md): Keeps an app built on paid AI APIs inside a fixed budget: setting money aside before each call, caps per device and network, choosing cheaper paths, caching and honest limit messages.
- [managed-agent-tools](managed-agent-tools/SKILL.md): Builds a multi-step agent on Sarvam Managed Agents whose tools run in the visitor's own browser, so private files never leave the device. Covers tool design, honest reporting, sealed sessions, versions and limits.
