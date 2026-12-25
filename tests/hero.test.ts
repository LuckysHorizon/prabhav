import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { heroBeats, heroDeliveries, heroLanguages, heroLines, heroPace } from "../lib/hero.ts";
import { languages, take } from "../lib/types.ts";

test("every home page line has its recording, its own script and sensible times", () => {
  for (const language of heroLanguages) for (const delivery of heroDeliveries) {
    const { rows, en, at: [second, end] } = heroLines[language][delivery];
    assert.ok(existsSync(new URL(`../public/hero/${language.slice(0, 2)}-${delivery}.m4a`, import.meta.url)), `${language} ${delivery}`);
    assert.ok(rows.every((row) => languages[language].script.test(row)));
    assert.equal(Boolean(en), language !== "en-IN");
    assert.ok(second > 0.5 && second < end && end < 7);
  }
});

test("home page lines can be performed in a lent voice", () => {
  for (const language of heroLanguages) {
    const { rows, en } = heroLines[language].cold;
    take.parse({
      id: `hero-${language}`, language, speaker: "man", technique: "reversal", text: rows.join(" "), meaning: en, note: "",
      delivery: heroPace("cold"), beats: heroBeats(language, "cold"), signature: "x",
    });
  }
});
