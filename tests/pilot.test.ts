import assert from "node:assert/strict";
import { test } from "node:test";
import { risky, best } from "../app/voice/hands.ts";
import type { Control } from "../app/voice/sight.ts";
import { isOurLine, pilotInput, settle, signLine } from "../lib/pilot.ts";

process.env.SESSION_SECRET ??= "a secret only for these tests, long enough";

const page = { path: "/revoice", title: "Re-voice", words: "", controls: [
  { kind: "files" as const, name: "Add a video" }, { kind: "button" as const, name: "Make my video", off: true }, { kind: "list" as const, name: "Speaks", now: "Hindi" }, { kind: "choice" as const, name: "A man" }] };
const input = { page, videos: ["tea", "road"], own: false };
const plan = (...steps: { do: string; at: number; text: string }[]) => settle({ kind: "act", say: "", more: false, steps } as Parameters<typeof settle>[0], input);

test("steps count controls from one, and come back counted from zero", () => {
  assert.deepEqual(plan({ do: "choose", at: 3, text: "Tamil" }), { steps: [{ do: "choose", at: 2, text: "Tamil" }], more: false });
});
test("a step the page can't take ends the plan, and the page is looked at again", () => {
  for (const wrong of [{ do: "press", at: 9, text: "" }, { do: "press", at: 0, text: "" }, { do: "press", at: 2, text: "" }, { do: "type", at: 4, text: "x" }, { do: "go", at: 0, text: "https://example.com" }, { do: "open", at: 1, text: "7" }])
    assert.deepEqual(plan({ do: "choose", at: 3, text: "Tamil" }, wrong, { do: "press", at: 4, text: "" }), { steps: [{ do: "choose", at: 2, text: "Tamil" }], more: true }, JSON.stringify(wrong));
});
test("nothing is done on a page that has been left", () => {
  assert.equal(plan({ do: "go", at: 0, text: "shorts" }, { do: "press", at: 4, text: "" }).steps.length, 1);
});
test("only lines the planner wrote can be read aloud", () => {
  const signature = signLine("te-IN", "సరే");
  assert.ok(isOurLine({ say: "సరే", language: "te-IN", signature }));
  assert.ok(!isOurLine({ say: "ఇంకేదో", language: "te-IN", signature }));
  assert.ok(!isOurLine({ say: "సరే", language: "hi-IN", signature }));
});
test("a request is one of sound, typing or a goal", () => {
  const base = { language: "te-IN", page, done: [], past: [], videos: [], own: false, asked: false, open: true };
  assert.ok(pilotInput.safeParse({ ...base, typed: "open the editor" }).success);
  assert.ok(!pilotInput.safeParse(base).success);
  assert.ok(!pilotInput.safeParse({ ...base, typed: "a", goal: "b" }).success);
});
test("what can't be taken back needs a yes, and ordinary work doesn't", () => {
  const button = (name: string) => ({ kind: "button", name }) as Control;
  for (const name of ["Delete", "Remove video 1", "Clear all scenes", "Forget my voice", "Start over", "New project"]) assert.ok(risky(button(name), "/studio"), name);
  for (const name of ["Make my video", "Write the lines", "Export", "Download"]) assert.ok(!risky(button(name), "/studio"), name);
  // The editor can undo these.
  assert.ok(!risky(button("Delete"), "/editor"));
  assert.ok(risky(button("Start over"), "/editor"));
  assert.ok(!risky({ kind: "box", name: "Remove the noise from" } as Control, "/studio"));
});
test("lists are matched by either name of a language", () => {
  assert.equal(best(["తెలుగు, Telugu", "தமிழ், Tamil"], "Tamil"), 1);
  assert.equal(best(["తెలుగు, Telugu", "தமிழ், Tamil"], "తెలుగు"), 0);
  assert.equal(best(["Any film", "Thriller"], "Comedy"), -1);
});
