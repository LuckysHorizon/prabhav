/** The Sarvam products we use. Icons are Sarvam's own: x and y place each tile on the opening's orbits, in percent. */
export const tools = [
  { name: "Sarvam 105B", icon: "sarvam-105b", x: 23, y: 16.3, tilt: -5, job: "asks what your scene leaves out" },
  { name: "Saaras", icon: "saaras", x: 14, y: 27.3, tilt: 6, job: "hears your scene, even when you mix languages, and times every word in your videos" },
  { name: "Document AI", icon: "document", x: 8.2, y: 54, tilt: -4, job: "reads a script page from a photo or PDF" },
  { name: "Bulbul", icon: "bulbul", x: 14.8, y: 74, tilt: 5, job: "reads the questions aloud, and steps in if the main voice is busy" },
  { name: "Sarvam Prism", icon: "prism", x: 77, y: 16.3, tilt: 5, job: "ranks the drafts so you only hear the best" },
  { name: "Token Factory", icon: "token-factory", x: 86, y: 27.3, tilt: -6, job: "runs the open model that looks at your clips, writes and directs the lines, and plans your edits" },
  { name: "Sarvam’s latest TTS model", short: "Latest TTS model", icon: "voice", x: 91.8, y: 54, tilt: 4, job: "performs the lines, in 11 languages" },
] as { name: string; short?: string; icon: string; x: number; y: number; tilt: number; job: string }[];
