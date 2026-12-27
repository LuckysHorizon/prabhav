// Writes and records what Saathi, the voice guide, says, in every language. Run it with: node --env-file=.env.local scripts/saathi.ts
// Only what is missing is made, so changing one phrase costs one phrase. It uses a little Sarvam credit.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { ask, call, Meter } from "../lib/sarvam.ts";
import { languageCodes, languages, type Language } from "../lib/types.ts";
import { voices } from "../lib/voices.ts";

const english: Record<string, string> = {
  welcome: "Hello. I am Saathi, an AI voice. I will tell you what your video shows. Tap anywhere on the screen to choose a video.",
  cancelled: "No video was chosen. Tap anywhere to choose one.",
  opening: "Opening your video. I am taking a look.",
  cantOpen: "I can't open this video. It may be longer than ninety seconds. Tap anywhere to choose another one.",
  chosen: "Tap once, and tell me what you want. For example: describe my video. Or, is my face in the frame?",
  describing: "I am describing your video now. It takes less than a minute. I will tell you when it is ready.",
  ready: "Your video is ready. Playing it now.",
  unsure: "I am not sure about some of the lines. Please ask someone who can see to check them.",
  after: "Tap, and tell me what to do next. You can change a line, hear it again, or save the video.",
  help: "You can say: describe my video. Play it. Read the lines. Make line two shorter. Remove line one. Save it. Choose another video. Or ask anything about the picture.",
  unclear: "I did not catch that. Tap, and say it again.",
  nothingYet: "There are no descriptions yet. Tap, and say: describe my video.",
  changed: "Done. I am making your video again.",
  noUndo: "There is nothing to undo.",
  removedLast: "That was the only line. To start again, tap and say: describe my video.",
  saveTap: "Tap anywhere to save your video.",
  saved: "Your video is saved.",
  another: "Tap anywhere to choose another video. It will replace this one.",
  language: "I will speak in this language from now on.",
  micBlocked: "I can't hear you, because the microphone is blocked. Allow the microphone, then tap again.",
  busy: "I am still working. I will tell you when it is ready.",
  wrong: "Something went wrong. Tap, and try again.",
  crowded: "Sarvam is very busy right now. Your video is safe. Wait a minute, then tap and say it again.",
  limit: "The free limit is used up for now. Please come back later.",
  playTap: "Tap anywhere to play your video.",
  stopped: "Stopped. Tap when you need me.",
  micAsk: "I need to hear you. If your browser asks about the microphone, choose Allow.",
  freeWelcome: "Hello. I am Saathi, an AI voice. I will tell you what your video shows. You don't need to keep tapping. Just talk to me when you hear this sound.",
  folder: "Tap once more, so that I can see the folder where you keep your videos. After that, just tell me which one to open.",
  files: "Tap once more, and choose one video or several. After that, just tell me which one to open.",
  freeChosen: "Tell me what you want. For example: describe my video. Or, is my face in the frame?",
  freeAfter: "What shall I do next? You can change a line, hear it again, or save the video.",
  freeUnclear: "I did not catch that. Please say it again.",
  freeNothing: "There are no descriptions yet. Say: describe my video.",
  freeStopped: "Stopped. Speak when you need me.",
  listStart: "These are your videos, newest first.",
  listPick: "Say the number of the one you want. Or say: more.",
  noMatch: "I can't find that video. Say: list my videos.",
  sureRemove: "Shall I remove this line? Say yes or no.",
  sureSwitch: "This video is not saved yet. Shall I open another one anyway? Say yes or no.",
  kept: "All right. I changed nothing.",
  rest: "I have turned the microphone off. Tap anywhere when you need me.",
  askLanguage: "Hello. I am Saathi, an AI voice. Which language shall I speak? Say its name.",
  tour1: "I will show you how this works. After this you don't need to tap. When you hear this sound, just talk. To go on, say: next. To leave, say: skip.",
  tour2: "To open a video, say: show my videos. I read out their names, and you say the number.",
  tour3: "Then say: describe my video. Or ask me anything about the picture.",
  tour4: "You can also change a line, remove it, or save the video. I always ask before I remove anything.",
  tour5: "To make me stop, just say: stop. You can say it even while I am talking. That is all. Let us begin.",
  folderHow: "Choose the folder with your videos, then press Select Folder. The folder may look empty there. That is all right.",
  practice: "I need one tap before I may see your own videos. Tap anywhere to show me their folder. Or open one of my practice videos by saying its number. One, a tea kettle. Two, glasses of tea. Three, a street at night.",
  agentHello: "Hello, I am Saathi. Tell me what you want to make, and I will do it for you.",
  agentSure: "This can't be undone. Shall I go ahead? Say yes or no.",
  line1: "Line one.", line2: "Line two.", line3: "Line three.", line4: "Line four.", line5: "Line five.", line6: "Line six.", line7: "Line seven.", line8: "Line eight.",
};
/** "Saathi" means companion. Spelled by hand, because in Tamil a near miss is a different and hurtful word. */
const names: Record<Language, string> = { "te-IN": "సాథీ", "hi-IN": "साथी", "ta-IN": "சாத்தி", "en-IN": "Saathi", "bn-IN": "সাথী", "mr-IN": "साथी", "gu-IN": "સાથી", "kn-IN": "ಸಾಥಿ", "ml-IN": "സാഥി", "pa-IN": "ਸਾਥੀ", "od-IN": "ସାଥୀ" };
/** The service limits how much is asked for in a minute. Waiting is enough. */
async function patiently<T>(job: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++) {
    try { return await job(); }
    catch (error) {
      if ((error as { status?: number }).status !== 429 || tries > 5) throw error;
      await new Promise((r) => setTimeout(r, 5000 * (tries + 1)));
    }
  }
}
const file = "app/saathi/phrases.json", meter = new Meter(), only = process.argv.slice(2);
const said: Record<string, Record<string, string>> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const ids = Object.keys(english), voiced = !only.includes("--words");
said["en-IN"] = english;

await Promise.all(languageCodes.map(async (code) => {
  const missing = ids.filter((id) => !said[code]?.[id]);
  if (missing.length) {
    const reply = await ask({
      name: "phrases", model: "deepseekv4.1-flash-1017-interactive", meter, maxTokens: 5000, temperature: 0.2,
      shape: z.object({ phrases: z.array(z.object({ id: z.string(), text: z.string() })) }),
      system: `You translate what a voice guide says to blind people using a phone into ${languages[code].name}. Many of them know no English. Write what a kind person would say aloud: everyday words, not bookish, and always the respectful form of "you".
- Everything is translated, above all the examples of what the listener can say ("describe my video", "is my face in the frame", "make line two shorter"). Write those as people would really ask for it in ${languages[code].name}.
- Only a few English words people use every day may stay: video, line, save, tap, screen, microphone, AI. Spell them in ${languages[code].name} script, except AI. No other Latin letters: not even for save, line, tap or folder. In Bengali always আপনি, never তুমি, also in the verbs.
- The guide's name is ${names[code]}. Spell it exactly like that. It speaks about itself as a woman where the grammar needs it.
- Keep every instruction exact and as short as the English.
Reply with the JSON on a single line, one entry for each id.`,
      user: missing.map((id) => `${id}: ${english[id]}`).join("\n"),
    });
    said[code] ??= {};
    for (const { id, text } of reply.phrases) if (missing.includes(id)) said[code][id] = text.trim();
  }
}));
writeFileSync(file, `${JSON.stringify(Object.fromEntries(languageCodes.map((c) => [c, Object.fromEntries(ids.map((id) => [id, said[c][id]]))])), null, 1)}\n`);

if (voiced) {
  const jobs = languageCodes.flatMap((code) => ids.map((id) => ({ code, id, to: `public/saathi/${code.slice(0, 2)}/${id}.mp3` }))).filter((j) => !existsSync(j.to));
  for (const code of languageCodes) mkdirSync(`public/saathi/${code.slice(0, 2)}`, { recursive: true });
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const text = said[job.code][job.id];
      const reply = await patiently(() => call("/text-to-speech", {
        model: process.env.SARVAM_TTS_BACKUP_MODEL?.trim() || "bulbul:v4-flash", text, language_code: job.code, speaker: voices[job.code].woman[0].id,
        speech_sample_rate: 24000, output_audio_codec: "mp3",
      }, 60_000)) as { audios: string[] };
      meter.add("say", 0, (text.length * 2) / 1000);
      writeFileSync(job.to, Buffer.from(reply.audios[0], "base64"));
    }
  };
  await Promise.all(Array.from({ length: 2 }, work));
}
console.log(`₹${meter.rupees.toFixed(2)}`);
