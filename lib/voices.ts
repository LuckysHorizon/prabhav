import type { Language } from "./types.ts";

type Voice = { id: string; name: string; home: string };

const v = (id: string, home: string): Voice => ({
  id, home, name: id[0].toUpperCase() + id.slice(1, id.indexOf("_")),
});

const tarun = v("tarun_te_narration", "Telugu");
const kavitha = v("kavitha_te_narration", "Telugu");
const mukul = v("mukul_hi_suspense", "Hindi");
const girish = v("girish_hi_devotional", "Hindi");
const aryaman = v("aryaman_hi_ads", "Hindi");
const ratan = v("ratan_hi_latenight", "Hindi");
const simran = v("simran_hi_latenight", "Hindi");
const sanchita = v("sanchita_hi_romantic", "Hindi");
const ritu = v("ritu_hi_conversation", "Hindi");
const shalini = v("shalini_hi_companion", "Hindi");
const aravind = v("aravind_ta_suspense", "Tamil");
const gokul = v("gokul_ta_narration", "Tamil");
const varun = v("varun_en_suspense", "English");
const rustom = v("rustom_en_suspense", "English");
const aparna = v("aparna_en_companion", "English");
const neha = v("neha_en_latenight", "English");

/**
 * The first voice in each list is used unless the writer picks another. Voices made for
 * stories and suspense come first: in our tests they changed most between emotions.
 */
export const voices: Record<Language, Record<"man" | "woman", Voice[]>> = {
  "te-IN": { man: [aravind, mukul, girish, aryaman, tarun], woman: [simran, ritu, shalini, kavitha] },
  "hi-IN": { man: [mukul, girish, aryaman, ratan], woman: [simran, ritu, shalini, sanchita] },
  "ta-IN": { man: [aravind, mukul, girish, gokul], woman: [simran, ritu, shalini, kavitha] },
  "en-IN": { man: [varun, rustom, aryaman], woman: [aparna, neha, simran] },
};
