# Prabhav Voice Director

The demo should let a creator change the feeling of a single sentence, hear the difference, and keep that choice when the video changes language. Keep this work inside the editor. The judge should reach the first comparison from the sample without uploading a file or recording a voice.

## Phase 1 · Direct one line

Implemented on this branch. Select an AI voice line in Adjust. Listen to the current take, change the mood and pace, then choose a sound before the words. Auto adds a sigh to a newly directed sad line. None suppresses it. Directions stay out of captions. Each new take retains its settings and backup status. A lent voice continues to take its character from the consented recording.

The server splits multi-sentence whispers with a limit of three extra calls per performance before retries. Only the first fragment gets the opening sound. The original beat indices still drive the editor and Dialogue. A peak limit protects the whisper gain stage. Silent stock takes trigger retry or fallback. Retakes share work only within one editing operation.

Automated checks cover signal handling, cue validation, timing, fallback and take restoration. Before release, test ten retakes, undo, reload, and MP4 export with captions. Check a small phone viewport and keyboard focus after playback. Use primary and backup configurations separately.

## Phase 2 · Compare performances and validate the beta

Ship this next. Start with the four-sentence Telugu example in public/listen/whisper.wav. Its measured voiced shares are 13%, 53%, 84% and 81%. The last two sentences clearly cross the project's 55% whisper heuristic. The new planner splits this input into four requests. Measure fresh output before claiming improvement.

1. Add an A/B player beside Takes. Switch between two existing takes at the same relative position, stop the other audio, and preserve the timeline until Keep is pressed. Provide keyboard controls and text labels. Never synthesize on hover or selection.
2. Offer a clearly labeled recorded example and an explicit live generation button. Show which engine actually answered. Keep fallback takes out of beta comparisons.
3. Compare the same speaker, script and pace with and without direction. Randomize playback order and match listening levels. Ask native listeners which feels more natural, which conveys the intended emotion, and whether any words changed. Allow ties and skip.
4. Save ratings locally. Export an opt-in report with language, stock voice, requested cue, timing, retries, fallback reason, cost, and listener verdict. Exclude recordings and scripts by default. Keep private beta feedback separate from public examples.

Start with six short scripts per language in Telugu, Hindi, Tamil and Indian English. Include a whisper, quiet threat, restrained grief, celebration, a code-mixed name and calm narration. Get three independent ratings per pair. Report counts, ties and language breakdowns. Expand only when directed takes win more often than they lose without increasing word errors. Report latency and spend per accepted take.

## Phase 3 · Pronunciation and character continuity

Store project-local character settings for stock voice per language, region, pace and pronunciation overrides. Keep the caption spelling separate from the spoken form. Preview a short phrase in context, show the affected lines, and regenerate only after confirmation. Keep original spellings for names, numbers and prices. Store no reusable voice sample in a character profile.

Pass when a creator can correct a name once across three lines, leave a second character unchanged, reload the project, undo the edit and export captions with the original spelling. Check same-script languages and mixed English words with native listeners.

## Phase 4 · Carry a performance across languages

Measure pauses, relative energy and duration locally per speaker. Display a simple labeled timeline with editable beats and a keyboard-accessible list. Let the creator confirm the intended emotion. Use timing to guide translation length, then align generated speech with Saaras. Flag uncertain alignments and overruns. Offer a shorter rewrite before accelerating a line. Never infer emotional accuracy from pitch alone.

Pass when a two-speaker Hindi sample can switch to Telugu and Tamil with distinct voices, preserved names and approved emotional turns. Review every overlap over 150 ms. A changed cut must mark affected versions stale before export.

## Phase 5 · Accessible narration and demo readiness

Add neutral, warm and energetic narration presets to Describe. Keep factual wording fixed. Preview the voice against the original dialogue and explain any picture holds. Check descriptions with blind or low-vision listeners and captions with Deaf or hard-of-hearing viewers. Record limitations alongside results.

Rehearse a 60-second demo. Spend 10 seconds on the original clip, 20 on the whisper comparison, 15 changing language, and 15 on the finished accessible clip and listener feedback. If time runs short, prioritize phases 1 and 2. Keep a labeled recorded demo available during outages.

## Architecture and release checks

- Keep direction validation in lib/revoice.ts, cue defaults in lib/recast.ts, and synthesis, retries and timing in lib/voice.ts. Keep model IDs and credentials server-side. Use one direction contract for editor and agent links.
- Keep take history in lib/editor.ts. Store optional fields for compatibility with existing projects. Keep playback, cancellation and per-operation caching in the browser. Avoid persisting raw consent audio.
- Before scaling comparisons, reserve for tagged text, retries, alignment and fallback. Set a shared request deadline and account for all outstanding calls before settling charges. Run staging checks for timeouts, cancellation, malformed responses and exhausted limits.
- Run pnpm test, pnpm typecheck and pnpm build for each phase. The current production build needs Google Fonts access. Package licensed local font files for an offline rebuild. Check real Android and iOS devices, microphone permissions, screen readers and export before making broad compatibility claims.
