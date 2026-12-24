import type { Language } from "./types.ts";

type Voice = { id: string; name: string; home: string };

const v = (id: string, home: string): Voice => ({
  id, home, name: id[0].toUpperCase() + id.slice(1, id.indexOf("_")),
});

const tarun = v("tarun_te_narration", "Telugu");
const kavitha = v("kavitha_te_narration", "Telugu");
const mukul = v("mukul_hi_suspense", "Hindi");
const ratan = v("ratan_hi_latenight", "Hindi");
const sanchita = v("sanchita_hi_romantic", "Hindi");
const simran = v("simran_hi_latenight", "Hindi");
const aravind = v("aravind_ta_suspense", "Tamil");
const gokul = v("gokul_ta_narration", "Tamil");
const varun = v("varun_en_suspense", "English");
const rustom = v("rustom_en_suspense", "English");
const neha = v("neha_en_latenight", "English");
const chandrika = v("chandrika_en_stories", "English");

/** The first voice in each list is used unless the writer picks another. */
export const voices: Record<Language, Record<"man" | "woman", Voice[]>> = {
  "te-IN": { man: [tarun, mukul, aravind], woman: [kavitha, sanchita, simran] },
  "hi-IN": { man: [mukul, ratan], woman: [sanchita, simran] },
  "ta-IN": { man: [aravind, gokul], woman: [sanchita, kavitha, simran] },
  "en-IN": { man: [varun, rustom], woman: [neha, chandrika] },
};
