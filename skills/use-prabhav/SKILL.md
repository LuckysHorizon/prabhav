---
name: use-prabhav
description: >-
  Uses Prabhav, a free studio for Indian creators, from an agent: checks and mends caption files, translates captions into 23 languages, finds a voice with a preview, writes a directed line for Sarvam's latest TTS model, and makes links that open the right Prabhav tool for a person. Use this when someone wants to caption, dub, re-voice, describe, shorten or check a video, hear dialogue performed, or connect Prabhav to an agent over MCP.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Start here
---

# Use Prabhav

Prabhav is at https://prabhav-studio.vercel.app. It has two sides: tools that you call, and tools that a person opens.

## Connect

The address for MCP over HTTP is `https://prabhav-studio.vercel.app/api/mcp`. There is no sign-in and no key.

```bash
claude mcp add --transport http prabhav https://prabhav-studio.vercel.app/api/mcp
```

For Cursor, VS Code, Cowork and others, see https://prabhav-studio.vercel.app/agents

## Tools you call

| Tool | Does | Costs |
|---|---|---|
| `check_captions` | Finds captions that are too fast, short, long or overlapping, and mends the timing | Free |
| `translate_captions` | Translates a caption file, and keeps its times | A shared daily allowance |
| `find_voice` | Lists voices for a language, with a preview link for each | Free |
| `direct_line` | Turns beats and feelings into the requests to send to Sarvam's latest TTS model, with a link where a person can hear it performed. Whispers come back as requests of their own, to be joined | Free |
| `open_tool` | Makes a link to the right tool for a person | Free |
| `open_video_check` | Makes a link that opens the Access agent with a request filled in | Free |
| `find_skill` | Searches this library, or returns a whole skill | Free |

## Tools a person opens

You can't upload a video to Prabhav, and you can't see one there. The person adds it, and it stays on their device. Use `open_tool`, and tell them in one sentence what to do when it opens.

| They want | Tool |
|---|---|
| To cut, caption, title or style a video | `editor` |
| A Short from clips, or from one long video | `shorts` |
| A video in another language | `revoice` |
| Film lines, written and performed | `studio` |
| To practise a scene aloud | `rehearse` |
| Spoken descriptions of the picture | `describe` |
| To know who their video leaves out | `access` |
| To do it all by talking | `saathi` |

## Rules

- Re-voice, Describe, Access and Saathi take videos of up to 90 seconds.
- Leave names and private details out of links.
- Never say that a file or a video is fully accessible, and never say that you made a video when you made a link.
- When the allowance is used up, say so. Don't try again in a loop.
- Offer to do the free check before a paid translation. A file with broken timing stays broken in every language.
