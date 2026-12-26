/** The Sarvam products we use. Icons are Sarvam's own: arc is its place in the row on phones. */
export const tools = [
  { name: "Sarvam 105B", icon: "sarvam-105b", arc: 0, job: "asks what your scene leaves out" },
  { name: "Saaras", icon: "saaras", arc: 1, job: "times every word in your videos, in any of 23 languages" },
  { name: "Document AI", icon: "document", arc: 2, job: "reads a script page from a photo or PDF" },
  { name: "Bulbul", icon: "bulbul", arc: 5, job: "reads the questions aloud, and steps in if the main voice is busy" },
  { name: "Sarvam Prism", icon: "prism", arc: 4, job: "ranks the drafts so you only hear the best" },
  { name: "Token Factory", icon: "token-factory", arc: 3, job: "runs the open model that looks at your clips, writes and directs the lines, and plans your edits" },
  { name: "Sarvam’s latest TTS model", short: "Latest TTS model", icon: "voice", arc: 6, job: "performs the lines, in 11 languages" },
] as { name: string; short?: string; icon: string; arc: number; job: string }[];

/** Used too, but not in the opening's row, which is drawn for seven. */
export const more = [
  { name: "Sarvam Dictate", job: "turns the way you talk into a finished scene, script or request, without the “um”s" },
  { name: "Sarvam Translate", job: "writes captions in 12 more languages, from Assamese to Urdu" },
  { name: "Voice Agents", job: "plays the other character when you rehearse aloud" },
  { name: "Managed Agents", job: "runs the agent that checks who your video leaves out, and fixes it" },
  { name: "Cowork", job: "uses Prabhav from a chat to check, fix and translate captions" },
];
