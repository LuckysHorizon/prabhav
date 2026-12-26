import { z } from "zod";
import { nameOf, tongueCodes, type Tongue } from "./access.ts";
import { captionFile, checkCaptions, mendCaptions, readCaptions } from "./captions.ts";
import { note } from "./http.ts";
import { translate } from "./letters.ts";
import { admit } from "./limits.ts";
import { rewrite } from "./recast.ts";
import { heardCodes, heardIn, type Heard } from "./revoice.ts";
import { Meter } from "./sarvam.ts";
import { ready, store } from "./store.ts";
import { captionOnly, type CaptionOnly, type Language } from "./types.ts";

/**
 * Prabhav's tools for other people's agents, over the Model Context Protocol (MCP).
 * They work on text. A video stays with its owner, who opens it in Prabhav from a link.
 */
const site = "https://prabhav-studio.vercel.app";
const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const file = z.string().min(10).max(60_000).describe("The whole caption file as text, in .srt or .vtt format, with its times.");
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
  open_video_check: {
    title: "Open a video in Prabhav",
    description: "Makes a link that opens Prabhav's Access agent with a request already filled in. Give it to a person who wants captions or spoken descriptions added to a video, or wants it checked for people who can't hear it, can't see it or are harmed by flashing. They add the video themselves, up to 90 seconds, and it stays on their device. You can't see the video or the result.",
    input: z.object({ request: z.string().trim().min(2).max(300).describe("What the person wants, in their own language. Leave out names and other private details.") }), costs: false,
    async run({ request }: { request: string }) { return { link: `${site}/access#ask=${encodeURIComponent(request)}`, next: "Open the link, add the video and press Send." }; },
  },
};
type Name = keyof typeof tools;

const listed = (Object.keys(tools) as Name[]).map((name) => {
  const { title, description, input, costs } = tools[name], { $schema: _, ...inputSchema } = z.toJSONSchema(input) as Record<string, unknown>;
  return { name, title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: !costs, openWorldHint: costs } };
});

const message = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number()]).optional(), method: z.string().max(100), params: z.record(z.string(), z.unknown()).optional() });
/** Answers one MCP message. Null means that it needs no answer. `explain` turns a fault into words that are safe to show. */
export async function answer(body: unknown, explain: (error: unknown) => string): Promise<object | null> {
  const parsed = message.safeParse(body);
  if (!parsed.success) return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "This isn't a valid request." } };
  const { id, method, params = {} } = parsed.data;
  if (id === undefined) return null;
  const reply = (result: object) => ({ jsonrpc: "2.0", id, result }), fault = (code: number, text: string) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
  if (method === "initialize") return reply({
    protocolVersion: versions.find((v) => v === params.protocolVersion) ?? versions[0], capabilities: { tools: {} }, serverInfo: { name: "prabhav", title: "Prabhav", version: "1.0.0" },
    instructions: `Prabhav helps make videos work for people who can't hear or see them. Use check_captions on a caption file, translate_captions for one of 23 languages (${Object.keys(heardIn).length} can be the starting language), and open_video_check when the person has the video itself. Never say that a video or a file is fully accessible.`,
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
