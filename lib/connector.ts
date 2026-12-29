import { z } from "zod";
import { nameOf, tongueCodes, type Tongue } from "./access.ts";
import { captionFile, checkCaptions, mendCaptions, readCaptions } from "./captions.ts";
import { note } from "./http.ts";
import { translate } from "./letters.ts";
import { admit } from "./limits.ts";
import { rewrite, speakable } from "./recast.ts";
import { heardCodes, heardIn, mostLetters as mostSpoken, type Heard } from "./revoice.ts";
import { Meter } from "./sarvam.ts";
import { ready, store } from "./store.ts";
import { site, search, skills } from "./skills.ts";
import { captionOnly, deliveries, emotions, languageCodes, languages, sounds, type Beat, type CaptionOnly, type Delivery, type Language } from "./types.ts";
import { parts, script, settings } from "./voice.ts";
import { mannerOf, previewOf, voices } from "./voices.ts";

/**
 * Prabhav's tools for other people's agents, over the Model Context Protocol (MCP).
 * They work on text. A video stays with its owner, who opens it in Prabhav from a link.
 */
const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const file = z.string().min(10).max(60_000).describe("The whole caption file as text, in .srt or .vtt format, with its times.");
const speaker = z.enum(["man", "woman"]), tongue = z.enum(languageCodes);
/** The pages a person can be sent to, and what to do there. */
const pages = {
  editor: "Add the video, then type or say what to change. It can caption, cut, title and style it, and add voices.",
  shorts: "Add clips, or choose One long video at the top, then press the button at the end.",
  revoice: "Add a video of up to 90 seconds where someone speaks, choose the new language, and press Make my video.",
  message: "Write the message, choose a voice, and press Make my voice message. Then share or download it.",
  studio: "Describe the scene and press Write the lines. Then listen to three takes.",
  rehearse: "Set the scene, allow the microphone, and say the first line.",
  describe: "Add a video of up to 90 seconds and press Describe my video.",
  access: "Add a video of up to 90 seconds and say what is needed.",
  saathi: "Tap once, allow the microphone, and just talk.",
} as const;
type Page = keyof typeof pages;
/** An agent may write tags of its own. Left in, they would be read aloud. */
const plain = (text: string) => text.replace(/<\/?[a-z]+>|\[[A-Z]+\]/gi, " ").replace(/[<>[\]{}*_#]/g, " ").replace(/\s+/g, " ").trim();
/** The most that is translated in one go. */
const mostCues = 120, mostLetters = 4000;

/** Written for the person who reads the answer. */
class Trouble extends Error {}
const read = (text: string) => {
  const cues = readCaptions(text);
  if (!cues.length) throw new Trouble("No captions with times were found. Give the whole .srt or .vtt file, with lines such as 00:00:01.000 --> 00:00:03.000.");
  return cues;
};

const tools = {
  check_captions: {
    title: "Check captions",
    description: "Checks a caption file for people who are deaf or hard of hearing, and for slower readers: captions that are too fast, too short, too long or overlapping. Returns every problem and a mended .vtt file. Only timing and splits are mended, never the words. Free. It checks the text and times only, not whether the words match the video.",
    input: z.object({ captions: file }), costs: false,
    async run({ captions }: { captions: string }) {
      const cues = read(captions), problems = checkCaptions(cues), mended = mendCaptions(cues), left = checkCaptions(mended);
      return { captions: cues.length, problems: problems.slice(0, 60), problems_found: problems.length, still_there_after_mending: left.slice(0, 30), mended_vtt: captionFile(mended) };
    },
  },
  translate_captions: {
    title: "Translate captions",
    description: `Translates a caption file into any of 23 Indian languages, including English, and keeps every time. Up to ${mostCues} captions and ${mostLetters} letters in one go. A person who knows the language should read the result before it is published.`,
    input: z.object({ captions: file, from: z.enum(heardCodes).describe("The language the captions are in now."), to: z.enum(tongueCodes).describe("The language wanted.") }), costs: true,
    async run({ captions, from, to }: { captions: string; from: Heard; to: Tongue }) {
      const cues = read(captions).map((c) => ({ ...c, text: c.text.slice(0, 300) })), size = cues.reduce((sum, c) => sum + c.text.length, 0);
      if (cues.length > mostCues || size > mostLetters) throw new Trouble(`This file is too long for one go. Send up to ${mostCues} captions and ${mostLetters} letters at a time.`);
      if ((from as string) === to) throw new Trouble("The captions are already in that language.");
      if (!ready()) throw new Trouble("Translation isn't connected right now.");
      const groups: (typeof cues)[] = [[]];
      for (const c of cues) { const g = groups.at(-1)!; if (g.length === 40 || g.reduce((sum, x) => sum + x.text.length, c.text.length) > 1400) groups.push([c]); else g.push(c); }
      // Every agent shares one small daily allowance, apart from the people who use the site.
      const settle = await admit(store(), "connector", { device: "connector", network: "connector", judge: false }, size * 0.004 + groups.length * 0.05), meter = new Meter();
      try {
        const out: string[] = [];
        for (const g of groups) out.push(...(to in captionOnly
          ? await translate(g.map((c) => c.text), from, to as CaptionOnly, meter)
          : (await rewrite({ lines: g.map((c) => ({ text: c.text, seconds: Math.min(90, Math.max(0.1, c.to - c.from)) })), from, to: to as Language, speaker: "woman" }, meter)).map((l) => l.text)));
        note("connector", meter, { to, captions: cues.length });
        return { language: nameOf(to), captions: cues.length, translated_vtt: captionFile(cues.map((c, i) => ({ ...c, text: out[i] }))) };
      } finally { await settle(meter.rupees); }
    },
  },
  find_voice: {
    title: "Find a voice",
    description: "Lists the AI voices that suit an Indian language, best first, with where each voice is from, what it was made for and a link to hear it. Use the ID as the speaker with Sarvam's text to speech, or in direct_line. Free.",
    input: z.object({ language: tongue.describe("The language to be spoken, such as te-IN."), speaker: speaker.optional().describe("Leave out for both.") }), costs: false,
    async run({ language, speaker: who }: { language: Language; speaker?: "man" | "woman" }) {
      const list = (["woman", "man"] as const).filter((s) => !who || s === who).flatMap((s) => voices[language][s].map((v, i) => ({ id: v.id, name: v.name, voice_of: `a ${s}`, home: v.home, manner: mannerOf(v), first_choice: !i, preview: `${site}${previewOf(language, v.id)}` })));
      return { language: languages[language].name, voices: list, note: "These are AI voices. Let the person listen before they choose." };
    },
  },
  direct_line: {
    title: "Direct a line",
    description: "Turns a line, split into beats with a feeling for each, into the requests that make Sarvam's latest TTS model act it, to be sent in order and joined, and a link where a person can hear it performed. Change the feeling between beats, because one feeling for a whole line sounds flat. Free. It makes no sound itself.",
    input: z.object({
      language: tongue, speaker, voice: z.string().max(60).optional().describe("An ID from find_voice. Leave out for our first choice."),
      delivery: z.enum(deliveries).default("open").describe("held is slow and controlled, open is normal, rush is fast."),
      beats: z.array(z.object({ text: z.string().trim().min(1).max(300).describe("The words, in the language's own script."), emotion: z.enum(emotions), sound: z.enum(sounds).default("none").describe("A human sound just before the words. Sad words need a sigh or a cry.") })).min(1).max(12),
    }), costs: false,
    async run({ language, speaker: who, voice, delivery, beats }: { language: Language; speaker: "man" | "woman"; voice?: string; delivery: Delivery; beats: { text: string; emotion: Beat["emotion"]; sound: Beat["sound"] }[] }) {
      const id = voice ?? voices[language][who][0].id;
      if (!voices[language][who].some((v) => v.id === id)) throw new Trouble("That voice isn't one of ours for this language and speaker. Use find_voice to get an ID.");
      const lines = beats.map((b) => ({ ...b, text: plain(b.text) }));
      if (lines.some((l) => !speakable(l.text, language))) throw new Trouble(`Write every beat in the letters ${languages[language].name} uses.`);
      if (lines.length > 1 && lines.reduce((sum, l) => sum + l.text.length, 0) > mostSpoken) throw new Trouble(`The voice takes up to ${mostSpoken} letters at a time. Send a shorter line.`);
      const played: Beat[] = lines.map((l) => ({ ...l, acted: l.text })), flat = new Set(lines.map((l) => l.emotion)).size === 1 && lines.length > 1;
      const tips = [flat && "Every beat has the same feeling, which often sounds flat. Try a turn.", lines.some((l) => l.emotion === "sad") && !lines.some((l) => l.emotion === "sad" && l.sound !== "none") && "Sadness without a sigh or a cry sounded flat in our tests."].filter(Boolean);
      return {
        requests: parts(played).map((some) => ({ text: script(some, delivery), language_code: language, speaker: id, ...settings(some, delivery, who) })), tips,
        join: "Send each request on its own and join the clips in order, with about 0.3 seconds between them. Whispered beats are apart because a long whisper turns into plain speech.",
        model: "Add the ID of Sarvam's latest TTS model yourself. The public model, Bulbul, doesn't understand these tags.",
        listen: `${site}/hear#line=${encodeURIComponent(JSON.stringify({ language, speaker: who, voice: id, delivery, lines }))}`,
      };
    },
  },
  open_tool: {
    title: "Open a Prabhav tool",
    description: "Makes a link to the right Prabhav tool for a person: editor (cut, caption, style), shorts (clips or a long video into Shorts), revoice (a video in another language), message (a written message as a voice message with feeling), studio (film lines, written and performed), rehearse (practise a scene aloud), describe (hear what a video shows), access (find who a video leaves out), saathi (everything by talking). Their video stays on their device, so you can't add it or see the result.",
    input: z.object({ tool: z.enum(Object.keys(pages) as [Page, ...Page[]]) }), costs: false,
    async run({ tool }: { tool: Page }) { return { link: `${site}/${tool}`, tell_them: pages[tool] }; },
  },
  find_skill: {
    title: "Find a skill",
    description: "Searches Prabhav's library of skills on Indian voices, emotion, dialogue, captions, dubbing, accessibility and Sarvam's tools. Give words to search for, or the exact name of a skill to read all of it. Free.",
    input: z.object({ search: z.string().trim().max(200).default("").describe("What you want to do. Leave empty for the whole list."), name: z.string().max(64).optional().describe("The exact name of one skill.") }), costs: false,
    async run({ search: words, name }: { search: string; name?: string }) {
      if (!name) return { skills: (words ? search(words) : skills()).map((s) => ({ name: s.name, description: s.description })), next: "Call find_skill again with a name to read that skill." };
      const found = skills().find((s) => s.name === name);
      if (!found) throw new Trouble("There is no skill with that name. Search for it first.");
      return { name, files: found.files };
    },
  },
  open_video_check: {
    title: "Open a video in Prabhav",
    description: "Makes a link that opens Prabhav's Access agent with a request already filled in. Give it to a person who wants captions or spoken descriptions added to a video, or wants it checked for people who can't hear it, can't see it or are harmed by flashing. They add the video themselves, up to 90 seconds, and it stays on their device. You can't see the video or the result.",
    input: z.object({ request: z.string().trim().min(2).max(300).describe("What the person wants, in their own language. Leave out names and other private details.") }), costs: false,
    async run({ request }: { request: string }) { return { link: `${site}/access#ask=${encodeURIComponent(request)}`, next: "Open the link, add the video and press Send." }; },
  },
};
type Name = keyof typeof tools;

export const listed = (Object.keys(tools) as Name[]).map((name) => {
  const { title, description, input, costs } = tools[name], { $schema: _, ...inputSchema } = z.toJSONSchema(input) as Record<string, unknown>;
  return { name, title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: !costs, openWorldHint: costs } };
});

export const about = { name: "prabhav", title: "Prabhav", version: "1.1.0" };
const message = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number()]).optional(), method: z.string().max(100), params: z.record(z.string(), z.unknown()).optional() });
/** Answers one MCP message. Null means that it needs no answer. `explain` turns a fault into words that are safe to show. */
export async function answer(body: unknown, explain: (error: unknown) => string): Promise<object | null> {
  const parsed = message.safeParse(body);
  if (!parsed.success) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "This isn't a valid request." } };
  const { id, method, params = {} } = parsed.data;
  if (id === undefined) return null;
  const reply = (result: object) => ({ jsonrpc: "2.0", id, result }), fault = (code: number, text: string) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
  if (method === "initialize") return reply({
    protocolVersion: versions.find((v) => v === params.protocolVersion) ?? versions[0], capabilities: { tools: {} }, serverInfo: about,
    instructions: `Prabhav helps people in India make videos, give them voices, and open them to people who can't hear or see them. Use check_captions on a caption file, translate_captions for one of 23 languages (${Object.keys(heardIn).length} can be the starting language), find_voice and direct_line to have a line performed, and open_tool or open_video_check when the person has the video itself. find_skill has guides on doing each of these well. Never say that a video or a file is fully accessible.`,
  });
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools: listed });
  if (method !== "tools/call") return fault(-32601, "That method isn't available.");
  const name = String(params.name);
  if (!Object.hasOwn(tools, name)) return fault(-32602, "There is no such tool.");
  const tool = tools[name as Name], input = tool.input.safeParse(params.arguments ?? {}), say = (text: string, isError = false) => reply({ content: [{ type: "text", text }], isError });
  if (!input.success) return say(`That input can't be used. ${input.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`.slice(0, 800), true);
  try { return say(JSON.stringify(await tool.run(input.data as never))); }
  catch (error) { return say(error instanceof Trouble ? error.message : explain(error), true); }
}
