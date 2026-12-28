import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { answer } from "../lib/connector.ts";
import { played } from "../lib/recast.ts";
import { checkCaptions, readCaptions } from "../lib/captions.ts";
import { voiceInput } from "../lib/revoice.ts";
import { generated } from "../lib/skill-parts.ts";
import { artifact, groups, index, search, skills } from "../lib/skills.ts";
import { languageCodes } from "../lib/types.ts";
import { parts, script, settings } from "../lib/voice.ts";
import { previewOf, voices } from "../lib/voices.ts";
import { check as checkFile, mend, read as readFile, write } from "../skills/caption-indian-languages/scripts/check-captions.mjs";
import * as acting from "../skills/direct-emotion/scripts/perform.mjs";
import { check as checkScript } from "../skills/write-for-the-ear/scripts/check-script.mjs";

type Reply = { result: { content: { text: string }[]; isError: boolean } };
const use = async (name: string, input: object) => { const { result } = await answer({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: input } }, String) as Reply; return { ...result, said: result.content[0].text }; };

test("every skill follows the Agent Skills format", () => {
  assert.ok(skills().length >= 20);
  for (const s of skills()) {
    assert.match(s.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(existsSync(`skills/${s.name}/SKILL.md`) && s.name.length <= 64, s.name);
    assert.ok(s.description.length > 80 && s.description.length <= 1024 && /\bUse (this|when)/.test(s.description), s.name);
    assert.ok(groups.includes(s.group as never), s.group);
    assert.ok(s.body.startsWith("# ") && s.body.split("\n").length < 500, s.name);
    for (const [, path] of s.body.matchAll(/\]\((references\/[^)]+)\)/g)) assert.ok(s.files.some((f) => f.path === path), `${s.name}: ${path}`);
  }
});

test("a skill that points to another points to one that exists", () => {
  const names = new Set(skills().map((s) => s.name)), theirs = new Set(["text-to-speech", "dubbing", "voice-cloning", "prism"]);
  for (const s of skills()) for (const [, name] of s.body.matchAll(/(?:See|see|Then read|\|) `([a-z]+(?:-[a-z]+)+)`/g)) assert.ok(names.has(name) || theirs.has(name), `${s.name} points to ${name}`);
});

test("the parts made from our code are up to date. If not, run node scripts/skills.ts", () => {
  for (const [path, text] of Object.entries(generated())) assert.equal(readFileSync(path, "utf8").replace(/\r\n/g, "\n"), text, path);
});

test("what agents download matches its fingerprint, and archives open", () => {
  for (const [i, s] of skills().entries()) {
    const { data, type, path } = artifact(s), listed = index().skills[i];
    assert.equal(listed.digest, `sha256:${createHash("sha256").update(data).digest("hex")}`);
    assert.ok(listed.url.endsWith(path));
    if (type === "archive") {
      const tar = gunzipSync(data), size = parseInt(tar.toString("ascii", 124, 135), 8);
      assert.equal(tar.toString("ascii", 0, 8), "SKILL.md");
      assert.equal(tar.toString("utf8", 512, 512 + size), s.files[0].text);
      assert.equal(tar.length % 512, 0);
    }
  }
  assert.equal(search("telugu emotion flat").some((s) => s.name === "direct-emotion"), true);
});

test("every voice can be heard before it is chosen, and Telugu starts with its own", () => {
  for (const code of languageCodes) for (const who of ["man", "woman"] as const) for (const v of voices[code][who]) assert.ok(existsSync(`public${previewOf(code, v.id)}`), `${code} ${v.id}`);
  assert.equal(voices["te-IN"].man[0].home, "Telugu");
  assert.equal(voices["te-IN"].woman[0].home, "Telugu");
});

test("sad lines start with a sigh, once in a row", () => {
  const beats = played([{ text: "a", emotion: "warm" }, { text: "b", emotion: "sad" }, { text: "c", emotion: "sad" }]);
  assert.deepEqual(beats.map((b) => b.sound), ["none", "sigh", "none"]);
  assert.equal(script(beats), "<happy>a</happy>\n\n<sad>[SIGH] b c");
});

test("an agent can direct a line, and its link holds the same line", async () => {
  const { said, isError } = await use("direct_line", { language: "te-IN", speaker: "woman", beats: [{ text: "వచ్చావా! <angry>", emotion: "joyful" }, { text: "ఎందుకు అబద్ధం చెప్పావు?", emotion: "sad" }] }), made = JSON.parse(said);
  assert.equal(isError, false);
  assert.equal(made.requests[0].text, "<happy>వచ్చావా!</happy>\n\n<sad>ఎందుకు అబద్ధం చెప్పావు?");
  assert.match(made.tips[0], /sigh/);
  assert.equal(voiceInput.parse(JSON.parse(new URLSearchParams(new URL(made.listen).hash.slice(1)).get("line")!)).voice, voices["te-IN"].woman[0].id);
  assert.equal((await use("direct_line", { language: "te-IN", speaker: "man", beats: [{ text: "नमस्ते दोस्त", emotion: "warm" }] })).isError, true);
  assert.equal((await use("direct_line", { language: "te-IN", speaker: "man", voice: "nobody", beats: [{ text: "రా", emotion: "warm" }] })).isError, true);
});

test("an agent can find voices, tools and skills", async () => {
  assert.ok(JSON.parse((await use("find_voice", { language: "ta-IN", speaker: "man" })).said).voices.every((v: { preview: string }) => v.preview.endsWith(".mp3")));
  assert.match(JSON.parse((await use("open_tool", { tool: "shorts" })).said).link, /\/shorts$/);
  assert.equal(JSON.parse((await use("find_skill", {})).said).skills.length, skills().length);
  assert.match(JSON.parse((await use("find_skill", { name: "direct-emotion" })).said).files[0].text, /^---\nname: direct-emotion/);
  assert.equal((await use("find_skill", { name: "../lib" })).isError, true);
});

test("skill pages use only what the site can show, and every script they name is there", () => {
  for (const s of skills()) {
    const prose = s.body.replace(/^```[\s\S]*?^```$/gm, "");
    assert.ok(!/^ +\S/m.test(prose), `${s.name} nests something in a list`);
    for (const [path] of s.body.matchAll(/scripts\/[a-z-]+\.mjs/g)) assert.ok(s.files.some((f) => f.path === path) || s.name !== "direct-emotion" && existsSync(`skills/${s.name}/${path}`), `${s.name}: ${path}`);
  }
});

test("the script agents get acts a line exactly as Prabhav does", () => {
  const b = (text: string, emotion: string, sound = "none") => ({ text, acted: text, emotion, sound }) as Parameters<typeof script>[0][number];
  const lines = [[b("a.", "cold"), b("b.", "cold")], [b("a", "warm"), b("b", "sad", "sigh"), b("c", "whisper"), b("d", "whisper"), b("e!", "shout")], [b("a", "afraid"), b("b", "unsure"), b("c", "joyful", "laugh")], Array.from({ length: 5 }, () => b("x".repeat(200), "angry"))];
  for (const line of lines) for (const delivery of ["held", "open", "rush"] as const) for (const who of ["man", "woman"] as const) {
    assert.deepEqual(acting.parts(line), parts(line));
    for (const some of parts(line)) { assert.equal(acting.script(some, delivery), script(some, delivery)); assert.deepEqual(acting.settings(some, delivery, who), settings(some, delivery, who)); }
  }
  assert.deepEqual(acting.problems({ language: "te-IN", voice: "v", speaker: "man", beats: [b("రా", "cold")] }), []);
  assert.equal(acting.problems({ language: "te-IN", voice: "v", speaker: "man", beats: [b("<angry>రా", "furious")] }).length, 2);
});

test("the caption script agrees with ours, and mends without losing a word", () => {
  const file = "1\n00:00:01,000 --> 00:00:03,500\nఈరోజు మనం మా ఊరి చివర ఉన్న చిన్న టీ కొట్టు దగ్గరికి వెళ్తున్నాం\n\n2\n00:00:03,000 --> 00:00:03,400\nహాయ్\n\n3\n00:01:10,000 --> 00:01:13,000\nनमस्ते दोस्तों\n";
  assert.deepEqual(readFile(file), readCaptions(file));
  assert.equal(checkFile(readFile(file)).length, checkCaptions(readCaptions(file)).length);
  const mended = mend(readFile(file));
  assert.equal(mended.map((c: { text: string }) => c.text).join(" "), readFile(file).map((c: { text: string }) => c.text).join(" "));
  for (const kind of [".srt", ".vtt"]) assert.deepEqual(readFile(write(mended, kind)).map((c: { text: string }) => c.text), mended.map((c: { text: string }) => c.text));
});

test("the script checker finds what a voice says wrong, and leaves good lines alone", () => {
  for (const bad of ["మీటింగ్ 3/11 న", "ధర ₹1,25,000", "ఫోన్ 98765 43210", "నాకు call చెయ్యి", "मेरे साथ రా", "రా 🙂", "[softly] రా"]) assert.ok(checkScript(bad, "te-IN").length, bad);
  for (const good of ["మీటింగ్ నవంబర్ మూడున, సాయంత్రం ఆరున్నరకి.", "<sad>[SIGH] ఎవరూ... ఫోన్ ఎత్తలేదు.</sad>", "AI తో చేశా."]) assert.deepEqual(checkScript(good, "te-IN"), [], good);
});
