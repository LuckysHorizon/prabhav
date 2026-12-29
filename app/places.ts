
/** Every tool, by the name people see, with what it does in one line. Menus, help and the home page all read from here, so a tool is called the same thing everywhere. */
export type Here = "home" | "make" | "editor" | "shorts" | "revoice" | "message" | "studio" | "rehearse" | "describe" | "access" | "saathi" | "agents";
export type Place = { id: Exclude<Here, "home" | "agents">; name: string; what: string };
export const groups: { name: string; places: Place[] }[] = [
  { name: "Make a video", places: [
    { id: "make", name: "Make my video", what: "Add your clips and get a finished video back" },
    { id: "editor", name: "Editor", what: "Cut, caption and style a video by asking" },
    { id: "shorts", name: "Shorts", what: "Turn clips or one long video into Shorts" },
  ] },
  { name: "Give it a voice", places: [
    { id: "revoice", name: "Re-voice", what: "Make a video speak another language" },
    { id: "message", name: "Voice message", what: "Send your words in a voice that means them" },
    { id: "studio", name: "Dialogue", what: "Describe a scene and hear its lines performed" },
    { id: "rehearse", name: "Rehearse", what: "Practise a scene with an AI partner" },
  ] },
  { name: "Open it to everyone", places: [
    { id: "describe", name: "Describe", what: "Hear what a video shows" },
    { id: "access", name: "Access", what: "Find who your video leaves out, and fix it" },
    { id: "saathi", name: "Saathi", what: "Do it by talking, with nothing to read" },
  ] },
];
export const places = groups.flatMap((g) => g.places);

type Guide = { title: string; steps: string[]; know: string[] };
const short = "Videos can be up to 90 seconds long.", stays = "The video stays on your device. Its sound and a few small stills go to Sarvam.", lost = "Nothing here is kept after you close the page, so download what you like.";
/** What to do on each page, in order, then what's worth knowing before you start. */
export const guides: Record<Here, Guide> = {
  home: { title: "Start here", steps: ["Press Make my video and add what you filmed.", "No video with you? Try it with our sample.", "Want something else? Open Tools, where each one says what it does."], know: ["It’s free, and there’s no account to make."] },
  make: { title: "Make your first video", steps: ["Choose one clip of you talking, or a few clips of anything.", "Wait while the quiet is cut and captions and a title go on.", "Change what you like, or switch off anything we did.", "Press Get it ready to post, then share or download it."], know: ["Your clips stay on your device. Their sound goes to Sarvam, and small stills too when nobody talks.", "You can add up to 12 clips. A long video can be cut into its best parts instead.", lost] },
  editor: { title: "Edit your first video", steps: ["Choose a video, or open our sample.", "Choose an idea such as Add captions, or ask for a change in your own words.", "Watch it happen. Undo takes it back.", "Press Export to save the video to your device."], know: ["Your project stays in this browser, so you can close the page and come back.", "There’s one project at a time. To start another, open Media and choose Start a new project at the end.", "Your files stay on your device. Sound and words go to Sarvam when you ask for captions or a voice."] },
  shorts: { title: "Make your first Short", steps: ["Add your clips, or choose One long video at the top.", "Pick a template and say what it’s about.", "Press the button at the end and wait while it’s written, voiced and cut.", "Change any line, then download it."], know: ["You can add up to 12 videos or pictures.", lost] },
  revoice: { title: "Give a video a new language", steps: ["Add a video where someone speaks.", "Pick the new language and voice.", "Press Make my video.", "Change any line, then download it."], know: [short, stays, "The lips don’t move to match the new voice."] },
  message: { title: "Send your first voice message", steps: ["Write your message, or press Speak it.", "Choose a voice. Hear plays each one for free.", "Press Make my voice message, then listen.", "Press Share or Download."], know: ["Change how any sentence feels, and it’s said again.", "Your words go to Sarvam to be read and spoken. Nothing is kept after you close the page."] },
  studio: { title: "Write your first line", steps: ["Say what’s happening in your scene. Type it, speak it or scan a page.", "Press Write the lines, and answer a question or two if it asks.", "Play the three takes and pick one.", "Push it further, change its language or turn it into a pitch video."], know: ["Examples under the box show how much to write.", "Your scenes are kept in this browser."] },
  rehearse: { title: "Rehearse a scene", steps: ["Pick a language and set the scene.", "Let the page use your microphone when it asks.", "Say your line. Your partner answers in character."], know: ["Find a quiet place, or use earphones, so it hears only you.", "Your partner is an AI voice."] },
  describe: { title: "Hear what a video shows", steps: ["Add a video.", "Ask what’s in the picture, or choose a language for the descriptions.", "Press Describe my video.", "Change any line, then download it."], know: [short, stays, "It can be wrong about what it sees, so check before you share."] },
  access: { title: "Open a video to everyone", steps: ["Add a video.", "Say what you need, or pick a common request.", "The agent checks it and adds what’s missing.", "Watch the result, then download it."], know: [short, stays, "It can miss something, so watch the result before you post it."] },
  agents: { title: "Connect your agent", steps: ["Choose the agent you use.", "Copy the address or the command, and add it there.", "Ask your agent for something, such as checking a caption file."], know: ["There’s no key and no account.", "Your agent works with text. A video stays with you, and your agent gives you a link to open it here."] },
  saathi: { title: "Talk to Saathi", steps: ["Tap once to start, and allow the microphone.", "Tap once more and show Saathi your videos folder. She remembers it.", "Then just talk: “open the newest one”, “describe it”, “save it”."], know: ["Browsers need a real tap before a page may use the microphone or see a folder. After that, your voice is enough.", "Nothing is sent while nobody speaks.", short] },
};

/** Short answers to what people ask first. `also` holds other words someone might look for. */
export type Quick = { ask: string; answer: string; also: string; to?: [string, string] };
export const quick: Quick[] = [
  { ask: "I’ve never edited before. Where do I start?", answer: "Press Make my video and add what you filmed. You get a finished one back, with a title, a cover and words to post it with.", also: "beginner new first easy simple youtube instagram reel", to: ["/make", "Make my video"] },
  { ask: "How do I add captions?", answer: "Open your video in the Editor and choose Add captions. They follow the voice, word by word.", also: "subtitles text srt words", to: ["/editor", "Open the Editor"] },
  { ask: "How do I change a video’s language?", answer: "Re-voice gives a video of up to 90 seconds a new voice in any of 11 languages.", also: "dub dubbing translate hindi telugu tamil voice", to: ["/revoice", "Open Re-voice"] },
  { ask: "Can it speak in my voice?", answer: "Yes. Read a short passage aloud, and it can perform your lines in your own voice.", also: "clone own copy record", to: ["/#voice", "Lend your voice"] },
  { ask: "How do I send a voice message on WhatsApp?", answer: "Write it in Voice message, choose a voice and press Share. If your browser can’t share, press Download and attach the file in your chat.", also: "voice note audio send text speech emotion feeling telegram friend family", to: ["/message", "Write a voice message"] },
  { ask: "How do I save my video?", answer: "Press Export in the Editor, or Download in any other tool. The file goes to your device’s downloads.", also: "export download save share mp4 instagram whatsapp" },
  { ask: "How do I undo something?", answer: "In the Editor, use the Undo arrow above the timeline. After the agent edits, Undo all of this takes back everything it did.", also: "back mistake wrong redo" },
  { ask: "How do I start a new project?", answer: "In the Editor, open Media and choose Start a new project at the end. It replaces the one you have, so export that first.", also: "delete remove clear new another", to: ["/editor", "Open the Editor"] },
  { ask: "Is my video uploaded?", answer: "No. The video stays on your device. Its sound, its words and sometimes a few small stills go to Sarvam to be understood.", also: "privacy private safe server data" },
  { ask: "Which languages work?", answer: "It understands speech in 23 languages, writes captions in 23 and speaks 11.", also: "hindi telugu tamil bengali marathi kannada malayalam gujarati punjabi odia english urdu" },
  { ask: "Why does it say Rate limit hit?", answer: "Everyone shares one spending limit, and each device has a daily share. The message says when to try again. Your work stays where it is.", also: "error stopped budget failed limit cost" },
  { ask: "I can’t see the screen, or can’t type", answer: "Saathi works by talking. Its button fills the screen, and it reads everything aloud.", also: "blind voice accessibility screen reader talk", to: ["/saathi", "Talk to Saathi"] },
  { ask: "Can my own agent use Prabhav?", answer: "Yes. Connect any agent that supports MCP. It can check and translate captions, find voices and direct lines.", also: "mcp connector cowork claude cursor skills api developer", to: ["/agents", "Connect your agent"] },
  { ask: "Do I need to pay or sign in?", answer: "No. It’s free to try, and there’s no account.", also: "price cost login account free" },
];
/** The answers that have every word typed. Small words don't count, so whole questions work too. */
export function find(words: string): Quick[] {
  const skip = new Set("a an the i my me to do does is it in on of can how what why which where with for and or video videos".split(" "));
  const all = words.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), kept = all.filter((w) => !skip.has(w));
  if (!kept.length) return quick;
  return quick.filter((q) => { const text = `${q.ask} ${q.answer} ${q.also}`.toLowerCase(); return kept.every((w) => text.includes(w.length > 4 ? w.replace(/(ing|s)$/, "") : w)); });
}
