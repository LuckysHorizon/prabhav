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
const [arnab, bimal, roopa] = [v("arnab_bn_conversation", "Bengali"), v("bimal_bn_suspense", "Bengali"), v("roopa_bn_conversational", "Bengali")];
const [soham, nilesh, rupali, mrunal] = [v("soham_mr_narration", "Marathi"), v("nilesh_mr_conversation", "Marathi"), v("rupali_mr_stories", "Marathi"), v("mrunal_mr_narration", "Marathi")];
const [bhavik, pooja] = [v("bhavik_gu_conversation", "Gujarati"), v("pooja_gu_conversational", "Gujarati")];
const [chetan, suchitra, chaitra] = [v("chetan_kn_conversation", "Kannada"), v("suchitra_kn_narration", "Kannada"), v("chaitra_kn_narration", "Kannada")];
const [harpreet, jaspal, anand] = [v("harpreet_pa_narration", "Punjabi"), v("jaspal_pa_banking", "Punjabi"), v("anand_pa_conversation", "Punjabi")];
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
  "bn-IN": { man: [mukul, girish, arnab, bimal], woman: [ritu, roopa, shalini, simran] },
  "mr-IN": { man: [mukul, soham, girish, nilesh], woman: [rupali, mrunal, ritu, simran] },
  "gu-IN": { man: [girish, mukul, bhavik], woman: [simran, pooja, shalini] },
  "kn-IN": { man: [girish, chetan, mukul], woman: [ritu, suchitra, chaitra, simran] },
  "ml-IN": { man: [mukul, aravind, girish], woman: [ritu, simran, shalini] },
  "pa-IN": { man: [mukul, harpreet, jaspal, anand], woman: [ritu, shalini, simran] },
  "od-IN": { man: [mukul, girish, aravind], woman: [ritu, simran, shalini] },
  "en-IN": { man: [varun, rustom, aryaman], woman: [aparna, neha, simran] },
};
