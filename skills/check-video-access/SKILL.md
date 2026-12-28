---
name: check-video-access
description: >-
  Checks whether a video leaves out people who are deaf, blind or harmed by flashing, and says plainly what is missing and what to fix first. Use this to review a video for accessibility, before publishing for schools, government, hospitals or public notices, or when someone says a relative can't hear, see or follow a video.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Access
---

# Check who a video leaves out

Answer three questions, in this order.

## 1. Can someone who can't hear follow it?

- Does anyone speak? If not, there is nothing to caption. Say so.
- Are captions already in the picture? Look in the middle of a spoken line, not at the start.
- Are they in a language this person reads? A grandmother who reads Telugu isn't helped by English captions.

## 2. Can someone who can't see follow it?

- Listen without looking. What do you miss: people, places, actions, prices, phone numbers on the screen?
- "Call this number" with the number only in the picture leaves people out.
- That you could see it doesn't make it good.

## 3. Can it hurt someone?

More than three flashes in any one second, over a large part of the picture, can cause a seizure. Red flashes are worse. If you find it, say when it happens. Cut that part, or warn people before the video starts.

## Report it

Give each question one line: what you found in this video, in plain words. Use three states: good, missing, or left as it is because the person chose that.

```text
Can't hear: missing. Three people speak, and there are no captions.
Can't see: missing. The phone number at 0:42 is only shown, never said.
Flashing: good. The most in any one second was one.
Not checked: whether the captions suit someone who reads slowly.
```

Then fix what was asked for. Captions help people who can't hear, and descriptions help people who can't see. If both are wanted, put both in one video.

## Be honest

- You checked three things. Never say that a video is fully accessible, or that it meets a law or a standard.
- Say what a tool told you. If a check failed, say that it wasn't done.
- Don't generate sign language. It needs a Deaf signer. Offer captions, and suggest finding one.
- Test with the people it's for.

Prabhav's Access agent does this check in the browser, and the video stays on the person's device. See `use-prabhav` for a link that opens it with the request filled in.
