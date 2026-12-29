import type { Here } from "./places.ts";

/** One stop: what to point at, what it's called, what it does, and sometimes what someone might type or say there. */
export type Stop = { at: string; title: string; text: string; say?: string };
const add = "#add-video, [data-sample]", go = ".composer .go";

/** The walk through each tool, in the order someone would use it. Anything that isn't on the screen is passed over, so one list serves phones and computers. */
export type TourPage = Exclude<Here, "home" | "agents"> | "lab";
export function shouldStartTour(key: string, replay: boolean, read: (key: string) => string | null) {
  if (replay) return true;
  try { return !read(key); } catch { return false; }
}

export const tours: Record<TourPage | "blank", Stop[]> = {
  lab: [
    { at: "#lab-language", title: "Choose a language", text: "Pick one of 11 languages. Each comes with two recorded whispers you can play for free." },
    { at: ".vl .ab-player", title: "Listen to A and B", text: "Switch takes to hear the same moment in both. Use Back to start to compare the opening words." },
    { at: ".vl fieldset:first-of-type", title: "Trust your ears", text: "Finish both takes to rate them. Save your votes on this device or skip to see how each whisper was made." },
    { at: ".vl article footer .vl-main", title: "Try a fresh comparison", text: "A live pair makes five requests. Save your votes first. Replay the example anytime for free." },
  ],
  make: [
    { at: "#add-video", title: "Add what you filmed", text: "One clip of you talking, or a few clips of anything. A finished video comes back." },
    { at: ".mk-or", title: "Nothing filmed yet?", text: "Our sample shows you the whole thing in a minute, and nothing of yours is used." },
    { at: ".mk-gets", title: "What you get", text: "The quiet cut, captions on, and a cover, titles and words to post it with. You can change any of it." },
  ],
  blank: [
    { at: ".ed-blank .controls", title: "Start with a video", text: "Choose one of yours, or open our sample to try things safely. Once it’s in, I’ll show you the rest." },
  ],
  editor: [
    { at: ".ed-quick, .ed-agent", title: "Just ask for a change", text: "Choose an idea or say it in your own words, in any language. The edits happen in front of you.", say: "Add captions and cut the pauses" },
    { at: ".ed-dock, .ed-left .ed-tabs", title: "Or do it yourself", text: "Media adds clips and sound. Captions writes what’s said. Voice speaks a new line. Look sets the colour and style." },
    { at: ".ed-play", title: "Watch it", text: "Play your video here, or step through it one frame at a time." },
    { at: ".ed-time", title: "This is your video over time", text: "Drag a clip to move it, or drag its edge to make it shorter. The Undo arrow takes back any change." },
    { at: ".ed-export-go", title: "Save it", text: "Export makes the finished video on your device, ready to post." },
  ],
  shorts: [
    { at: "main .ways", title: "Two ways to begin", text: "Bring several clips, or give it one long video and let Sarvam find the best moments." },
    { at: "#add-clips, #add-video, [data-sample]", title: "Add what you filmed", text: "Choose from your device. Nothing to hand? The sample works the same way." },
    { at: ".templates label:nth-of-type(-n+3)", title: "Pick a template", text: "It sets how long your Short runs and what happens when. The bars show its rhythm." },
    { at: "#idea", title: "Say what it’s about", text: "Tap a ready idea, or write a sentence or two in any language.", say: "My mother’s pickle shop in Guntur. Open on Sundays." },
    { at: go, title: "Get a finished Short", text: "The words, voice, captions and cuts are made for you. You can change any line afterwards." },
  ],
  revoice: [
    { at: add, title: "Add a video with someone talking", text: "Up to 90 seconds. The video stays on your device, and its sound goes to Sarvam." },
    { at: ".step:nth-of-type(2) textarea", title: "Have the script already?", text: "Paste it here. If not, leave this empty and Prabhav listens for the words itself." },
    { at: ".step:nth-of-type(3) .pick:first-child", title: "Choose the new language", text: "Your video can speak any of 11 languages." },
    { at: ".step:nth-of-type(3) .pick:nth-child(n+2):nth-child(-n+3)", title: "Choose who says it", text: "Pick a man or a woman, then the voice that performs it." },
    { at: go, title: "Hear it in a new language", text: "Each new line starts where the old one did. Change any line and make it again." },
  ],
  message: [
    { at: ".vm .composer textarea", title: "Write what you want to say", text: "Text it the way you always do. Telugu or Hindi in English letters is fine, and emoji help it feel right.", say: "Amma, nenu safe ga cherukunna ❤️" },
    { at: ".vm-voices", title: "Choose who says it", text: "Press Hear to try a voice for free. The last choice is your own voice." },
    { at: ".vm-go .button", title: "Hear it with feeling", text: "Each sentence gets its own feeling. You can change any of them, then share or download it." },
  ],
  studio: [
    { at: "#scene", title: "Describe the moment", text: "Who’s there, what just happened, and what should people feel? Mix languages freely.", say: "He comes home after ten years. His father only asks if he has eaten." },
    { at: ".composer .speak, .composer .tools > .tool", title: "You don’t have to type", text: "Speak it aloud, scan a page with your camera, or upload pages you already have." },
    { at: ".setup-open, #setup", title: "Choose how it sounds", text: "Set the language, who’s speaking, the way they talk and the kind of film." },
    { at: go, title: "Hear it performed", text: "You get three takes to play. Keep the best, push it further, or turn it into a pitch video." },
    { at: ".tries .tool", title: "No scene in mind?", text: "Choose an example. It fills the box, and you can change it." },
  ],
  rehearse: [
    { at: ".opening > .setup", title: "Pick a language", text: "You and your partner both speak it." },
    { at: ".composer > textarea", title: "Set the scene", text: "Where are you, and what’s going wrong between you?", say: "The last bus has gone. She blames me." },
    { at: ".roles", title: "Say who’s who", text: "Name the person you play and the person your partner plays." },
    { at: go, title: "Then just talk", text: "Let the page use your microphone and say your first line. Your partner answers in character." },
    { at: ".tries .tool", title: "Or start from one of these", text: "Each one fills in the scene and both people." },
  ],
  describe: [
    { at: add, title: "Add your video", text: "Up to 90 seconds. Only its sound and a few small stills go to Sarvam." },
    { at: "#about", title: "Names it should get right", text: "Tell it who and what is in the video, so it doesn’t have to guess.", say: "Ammamma, our shop in Guntur, the red scooter" },
    { at: ".step:nth-of-type(2) .pick:nth-child(-n+3)", title: "Choose the voice", text: "Pick the language and who reads the descriptions." },
    { at: ".step:nth-of-type(2) .pick:nth-child(4)", title: "When nobody pauses", text: "The picture can wait while it’s described, or descriptions can stay inside the pauses." },
    { at: go, title: "Hear what it shows", text: "A voice describes the picture. Change any line, then download it." },
  ],
  access: [
    { at: add, title: "Add your video", text: "Up to 90 seconds. It’s checked for people who can’t hear it, can’t see it or are harmed by flashing." },
    { at: "#wish", title: "Say who it’s for", text: "Use your own words. The agent works out what the video needs.", say: "My grandmother can’t hear. Add Telugu captions." },
    { at: ".asks", title: "Or choose a request", text: "The first one only checks. The others add what’s missing too." },
    { at: ".access-note", title: "Watch it before you post", text: "The agent can miss something, so the last look is yours." },
  ],
  saathi: [
    // Saathi says these cards aloud, in the listener's language, so only the places are taken from here. The words are tour1 to tour5 in saathi/phrases.json.
    { at: ".s-tap > span", title: "Tap anywhere", text: "This whole screen is one button. The first tap lets Saathi listen, so you don’t have to keep tapping." },
    { at: ".s-tap > span", title: "Then show your videos", text: "The next tap chooses a folder, or a few videos. After that, say which one to open." },
    { at: ".s-tap > span", title: "Then just talk", text: "Saathi answers, describes your video and saves it, hands-free.", say: "What’s happening in my video?" },
  ],
};
