import type { Place } from "../app/places.ts";
import { callRupees, callSeconds } from "./rehearse.ts";
import catalog from "../public/audition/catalog.json" with { type: "json" };

// Historical runs from README → What we measured and docs/GUIDE → Keeping the cost of writing down.
// Component estimates use the same accounting as the server, not customer prices.
export const writing = { before: 0.41, now: 0.21 };
export const reduction = Math.round(100 * (1 - writing.now / writing.before));
export const inr = (amount: number) => amount === 0 ? "₹0" : "₹" + amount.toFixed(2);

type Example = {
  task: string;
  cost: number;
  high?: number;
  basis: "Local" | "Test run" | "Estimate";
  saving: string;
};

export const costs: Record<Place["id"] | "lab" | "agents", Example> = {
  make: {
    task: "Finish a 13-second talking clip", cost: 0.15, basis: "Test run",
    saving: "Cuts, captions and the finished file are made in your browser. We listen once, and one request writes the title, the post and the tags together.",
  },
  editor: {
    task: "Manual cuts and export", cost: 0, basis: "Local",
    saving: "Your browser cuts and renders the video. AI edits, captions and new voices use the shared budget.",
  },
  shorts: {
    task: "Write and voice one Short", cost: 0.71, high: 1, basis: "Test run",
    saving: "The browser assembles the clips. When finding highlights in a long talk, we reuse speech we already transcribed.",
  },
  revoice: {
    task: "Dub a 13-second clip", cost: 0.45, high: 0.55, basis: "Test run",
    saving: "We group lines by speaker and reuse unchanged recordings. Adjusting captions alone needs no new voice.",
  },
  message: {
    task: "Say a message of two or three sentences", cost: 0.17, high: 0.60, basis: "Test run",
    saving: "A message is read once. Trying another voice pays only for the voice, and going back to one you heard is free.",
  },
  studio: {
    task: "Write one scene, before audio", cost: writing.now, basis: "Test run",
    saving: "Two writers start the scene. A third runs only if fewer than three lines pass review. Typing also avoids the ₹0.50 per page scan.",
  },
  rehearse: {
    task: `${callSeconds}-second call only`, cost: callRupees, basis: "Estimate",
    saving: "We cap the call length and budget the full call when it opens, including tax. Preparing the scene costs extra.",
  },
  describe: {
    task: "Ask about one shot", cost: 0.04, basis: "Test run",
    saving: "A question uses a few frames around the playhead. Describing a full 13-second clip cost about ₹0.56 in our test.",
  },
  access: {
    task: "Check 13 seconds and add Telugu captions", cost: 0.50, basis: "Test run",
    saving: "The browser checks for flashes and renders captions locally. The agent and speech processing account for the AI spend.",
  },
  saathi: {
    task: "Transcribe 6 seconds of speech", cost: 6 * 30 / 3600, basis: "Estimate",
    saving: "Silence stays on your device. Understanding the request, speaking a reply and running the chosen tool cost extra.",
  },
  lab: {
    task: "Live pair across 11 languages", cost: Math.min(...Object.values(catalog).map(p => p.rupees)), high: Math.max(...Object.values(catalog).map(p => p.rupees)), basis: "Test run",
    saving: `Replay the saved pair for ₹0. Only a fresh comparison makes the ${catalog["te-IN"].calls} speech requests.`,
  },
  agents: {
    task: "Check a caption file", cost: 0, basis: "Local",
    saving: "Timing and overlap checks use rules without a model call. Translation and voice generation are separate.",
  },
};
