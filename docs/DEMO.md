# One minute with Voice Director

Preload /demo, /lab, /revoice and /demo#narration. Prepare a dubbed clip in Re-voice before presenting. Save the three WAV files from public/narration locally for a network outage.

| Time | Action |
| --- | --- |
| 0–10 s | Play the original scene. Point out the gap before the next line. |
| 10–30 s | Play the two whisper takes in the lab. Ask which sounds closer to someone trying to keep a secret. |
| 30–45 s | Show Direct the dub and play the prepared translation. Point to the timing review. |
| 45–60 s | Play neutral and energetic in the recorded Hindi example. Show the hold times and ask whether both speakers were easy to follow. |

The Hindi example is a staged audio scene. A one-second gap precedes the tea seller. The same synthetic dialogue follows each description. The extra time represents a picture hold. No live account is needed for these files.

Run `node --env-file=.env.local scripts/check-narration.ts` to regenerate the examples with paid API calls. Review the recognized words before publishing. The first run recovered both lines in order with दो transcribed as 2. This measures speech recognition and timing, not listener preference.

## Pending audience review

Ask blind or low-vision listeners to navigate Describe, preview the mix and recount the action and dialogue. Ask Deaf or hard-of-hearing viewers to review caption timing, speaker changes and readability through holds. Record consented feedback, language, assistive technology, missed details and changes before claiming validation.
