import assert from "node:assert/strict";
import { test } from "node:test";
import { applySteps, once, describe } from "../lib/agent.ts";
import * as e from "../lib/editor.ts";

const base = (): e.Project => ({ ...e.empty(), clips: ["a", "b"].map((id) => ({ ...e.newClip("m", 10, false), id })), texts: [{ id: "t", role: "title", text: "Hi", language: "en-IN", start: 12, length: 2, words: [], place: e.still, keys: [] }] });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test("times in one answer all mean the timeline as it was", () => {
  const p = applySteps(base(), [{ do: "cut", from: 1, to: 3 }, { do: "cut", from: 2, to: 4 }, { do: "title", text: "నమస్కారం", from: 10, to: 12 }, { do: "set", id: "b", speed: 2 }], "en-IN");
  near(e.mainLength(p), 7 + 5);
  const added = p.texts.find((t) => t.text === "నమస్కారం")!;
  assert.equal(added.language, "te-IN"); near(added.start, 7);
  near(p.texts.find((t) => t.id === "t")!.start, 8);
});

test("steps for things that aren't there, or that would empty the video, change nothing", () => {
  const p = base();
  assert.deepEqual(applySteps(p, [{ do: "delete", id: "zz" }, { do: "set", id: "zz", speed: 3 }, { do: "place", id: "zz", x: 1 }, { do: "trim", id: "zz", to: 1 }, { do: "cut", from: 0, to: 20 }], "en-IN"), p);
  assert.equal(applySteps(p, [{ do: "set", id: "a", speed: 900, volume: -4 }], "en-IN").clips[0].speed, 4);
});

test("a trim keeps the part that was asked for, and keyframes animate", () => {
  near(e.mainLength(applySteps(base(), [{ do: "trim", id: "b", from: 12, to: 15 }], "en-IN")), 13);
  const p = applySteps(base(), [{ do: "place", id: "t", from: 12, scale: 0.5 }, { do: "place", id: "t", from: 13, scale: 1.5 }], "en-IN");
  assert.equal(p.texts[0].keys.length, 2); near(e.placeAt(p.texts[0], 0.5).scale, 1);
});

test("the agent reads the project, and is told when nothing was heard", () => {
  assert.match(describe(base(), { m: "tea.mp4" }, {}, [], 0), /a 0\.00-10\.00 "tea\.mp4"[\s\S]*not heard yet/);
  assert.match(describe(base(), {}, { m: [] }, [], 0, "a"), /Selected: a[\s\S]*nobody speaks/);
});

test("a title asked for twice is added once, and captions can change their letters alone", () => {
  const title = { do: "title" as const, text: "రాజు టీ స్టాల్", from: 0, to: 3, letters: "board" as const };
  const p = applySteps(base(), [title, title, { do: "look", letters: "board" }], "te-IN");
  assert.equal(p.texts.filter((t) => t.text === title.text).length, 1);
  assert.equal(p.letters, "board");
  assert.equal(p.look, base().look);
});

test("a title made with a new look wears it, a step given twice runs once, and a font can be asked for", () => {
  const title = { do: "title" as const, text: "चाय", from: 0, to: 4, look: "poster" as const, letters: "highlight" as const };
  const p = applySteps(base(), once([{ do: "look", look: "poster" }, title, { ...title }]), "hi-IN"), made = p.texts.find((t) => t.text === "चाय")!;
  assert.equal(once([title, { ...title }]).length, 1);
  assert.deepEqual(e.styleFor(p, made), { look: "poster" });
  assert.equal(applySteps(base(), [{ do: "look", font: "poppins" }], "en-IN").font, "poppins");
  assert.equal(applySteps(base(), [{ do: "look", font: "poppins" }], "en-IN").look, base().look);
});
