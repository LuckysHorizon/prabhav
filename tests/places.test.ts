import assert from "node:assert/strict";
import { test } from "node:test";
import { flavour, moods, placeIn, places, placesIn, reminder, speech } from "../lib/places.ts";
import { languageCodes, sceneInput } from "../lib/types.ts";

const script: Record<string, RegExp> = { "te-IN": /^[\p{Script=Telugu}\u200c\s]+$/u, "hi-IN": /^[\p{Script=Devanagari}\s]+$/u, "ta-IN": /^[\p{Script=Tamil}\s]+$/u, "en-IN": /^$/ };

test("every place belongs to one language and is written in its script", () => {
  const listed = languageCodes.flatMap((c) => placesIn[c]);
  assert.deepEqual([...listed].sort(), Object.keys(places).sort());
  for (const code of languageCodes) for (const id of placesIn[code]) for (const pair of places[id].pairs) for (const form of pair) {
    assert.match(form, script[code], `${id}: ${form}`);
  }
});

test("a place adds its speech, and everyday speech adds nothing", () => {
  assert.match(speech("te-IN", "telangana"), /Telangana/);
  assert.equal(speech("te-IN", "everyday"), "");
  assert.equal(speech("hi-IN", "telangana"), "");
  assert.equal(reminder("ta-IN", "everyday"), "");
  for (const code of languageCodes) for (const id of placesIn[code]) assert.ok(speech(code, id).length < 1500, id);
});

test("local forms are counted as whole words", () => {
  assert.equal(flavour("నాయిన ఏడ పోయిండు?", "te-IN", "telangana"), 3);
  assert.equal(flavour("వాడు ఎక్కడికి వెళ్ళాడు?", "te-IN", "telangana"), 0);
  assert.equal(flavour("मेरेको इधरिच रहना है", "hi-IN", "mumbai"), 2);
});

test("a scene that names a town offers its speech, in the right language only", () => {
  assert.equal(placeIn("A village near Karimnagar, at night", "te-IN"), "telangana");
  assert.equal(placeIn("மதுரை ரயில் நிலையம்", "ta-IN"), "madurai");
  assert.equal(placeIn("A village near Karimnagar", "hi-IN"), undefined);
  assert.equal(placeIn("Two brothers argue at home", "te-IN"), undefined);
});

test("older requests without a place or a kind of film still work", () => {
  const read = sceneInput.parse({ scene: "Two brothers argue at home", language: "te-IN", speaker: "man" });
  assert.equal(read.place, "everyday");
  assert.equal(moods[read.mood].guide, "");
  assert.equal(sceneInput.safeParse({ ...read, place: "atlantis" }).success, false);
});
