import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCaptions, lengthOf, mendCaptions, readCaptions } from "../lib/captions.ts";
import { answer } from "../lib/connector.ts";

const srt = "1\r\n00:00:01,000 --> 00:00:01,400\r\n<i>यह चाय बहुत अच्छी है</i>\r\n\r\n2\r\n00:00:04,000 --> 00:00:09,000\r\nSecond line\r\nin two rows\r\n";
type Reply = { result: { content: { text: string }[]; isError: boolean; tools: { name: string }[]; protocolVersion: string }; error: { code: number } };
const ask = async (method: string, params?: object) => await answer({ jsonrpc: "2.0", id: 1, method, params }, () => "failed") as Reply;
const use = async (name: string, input: object) => (await ask("tools/call", { name, arguments: input })).result;

test("both kinds of caption file are read, without their markup", () => {
  assert.deepEqual(readCaptions(srt), [{ from: 1, to: 1.4, text: "यह चाय बहुत अच्छी है" }, { from: 4, to: 9, text: "Second line in two rows" }]);
  assert.equal(readCaptions("WEBVTT\n\nNOTE hello\n\n01:02.500 --> 01:04.000 align:start\nHi")[0].from, 62.5);
  assert.deepEqual(readCaptions("only words"), []);
  assert.equal(lengthOf("कि"), 1);
});

test("mending fixes timing and length, and never changes a word", () => {
  const cues = [{ from: 0, to: 0.4, text: "Too quick for most people to read" }, { from: 3, to: 9, text: "word ".repeat(40).trim() }, { from: 8, to: 12, text: "This one starts early" }], mended = mendCaptions(cues);
  assert.ok(checkCaptions(cues).length >= 4);
  assert.deepEqual(checkCaptions(mended).filter((p) => !/fast/.test(p.problem)), []);
  assert.equal(mended.map((c) => c.text).join(" "), cues.map((c) => c.text).join(" "));
  mended.forEach((c, i) => { assert.ok(c.to > c.from); if (mended[i + 1]) assert.ok(c.to <= mended[i + 1].from + 1e-9); });
});

test("the connector speaks the protocol", async () => {
  assert.equal((await ask("initialize", { protocolVersion: "2025-06-18" })).result.protocolVersion, "2025-06-18");
  assert.equal((await ask("initialize", { protocolVersion: "1999-01-01" })).result.protocolVersion, "2025-11-25");
  assert.deepEqual((await ask("tools/list")).result.tools.map((t) => t.name), ["check_captions", "translate_captions", "find_voice", "direct_line", "open_tool", "find_skill", "open_video_check"]);
  assert.equal(await answer({ jsonrpc: "2.0", method: "notifications/initialized" }, String), null);
  assert.equal((await ask("resources/list")).error.code, -32601);
  assert.equal((await ask("tools/call", { name: "constructor" })).error.code, -32602);
  assert.ok("error" in (await answer([1], String))!);
});

test("bad input gets an explanation, and a link carries the request safely", async () => {
  assert.equal((await use("check_captions", {})).isError, true);
  assert.match((await use("check_captions", { captions: "no times in here" })).content[0].text, /No captions with times/);
  assert.match((await use("translate_captions", { captions: srt, from: "hi-IN", to: "hi-IN" })).content[0].text, /already/);
  const { link } = JSON.parse((await use("open_video_check", { request: "माँ के लिए & #x" })).content[0].text);
  assert.equal(new URLSearchParams(new URL(link).hash.slice(1)).get("ask"), "माँ के लिए & #x");
});
