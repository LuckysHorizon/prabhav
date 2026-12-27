import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { answer } from "../lib/connector.ts";
import { played } from "../lib/recast.ts";
import { voiceInput } from "../lib/revoice.ts";
import { generated } from "../lib/skill-parts.ts";
import { artifact, groups, index, search, skills } from "../lib/skills.ts";
import { languageCodes } from "../lib/types.ts";
import { script } from "../lib/voice.ts";
import { previewOf, voices } from "../lib/voices.ts";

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
  assert.equal(script(beats), "<happy>a</happy> <sad>[SIGH] b c");
});

test("an agent can direct a line, and its link holds the same line", async () => {
  const { said, isError } = await use("direct_line", { language: "te-IN", speaker: "woman", beats: [{ text: "వచ్చావా! <angry>", emotion: "joyful" }, { text: "ఎందుకు అబద్ధం చెప్పావు?", emotion: "sad" }] }), made = JSON.parse(said);
  assert.equal(isError, false);
  assert.equal(made.request.text, "<happy>వచ్చావా!</happy> <sad>ఎందుకు అబద్ధం చెప్పావు?");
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
