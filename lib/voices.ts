import type { Language } from "./types.ts";

export type Voice = { id: string; name: string; home: string };

const v = (id: string, home: string): Voice => ({
  id, home, name: id[0].toUpperCase() + id.slice(1, id.indexOf("_")),
});

const tarun = v("tarun_te_narration", "Telugu");
const kavitha = v("kavitha_te_narration", "Telugu");
const poojaTe = v("pooja_te_conversation", "Telugu");
const mukul = v("mukul_hi_suspense", "Hindi");
const girish = v("girish_hi_devotional", "Hindi");
const aryaman = v("aryaman_hi_ads", "Hindi");
const ratan = v("ratan_hi_latenight", "Hindi");
const simran = v("simran_hi_latenight", "Hindi");
const sanchita = v("sanchita_hi_romantic", "Hindi");
const ritu = v("ritu_hi_conversation", "Hindi");
const shalini = v("shalini_hi_companion", "Hindi");
const [ashok, roopaHi] = [v("ashok_hi_character", "Hindi"), v("roopa_hi_narration", "Hindi")];
const vijay = v("vijay_ta_narration", "Tamil");
const [mukulMr, ishitaMr] = [v("mukul_mr_stories", "Marathi"), v("ishita_mr_conversational", "Marathi")];
const [shubhEn, girishEn, aditi, chandrika] = [v("shubh_en_audiobook", "English"), v("girish_en_documentary", "English"), v("aditi_en_stories", "English"), v("chandrika_en_stories", "English")];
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
 * Telugu starts with its own voices. In 150 more recordings they moved as much as the Hindi ones, without the accent.
 */
export const voices: Record<Language, Record<"man" | "woman", Voice[]>> = {
  "te-IN": { man: [tarun, aryaman, girish, mukul, aravind], woman: [poojaTe, simran, kavitha, ritu, shalini] },
  "hi-IN": { man: [mukul, girish, aryaman, ratan, ashok], woman: [simran, ritu, shalini, sanchita, roopaHi] },
  "ta-IN": { man: [aravind, mukul, girish, gokul, vijay], woman: [simran, ritu, shalini, kavitha] },
  "bn-IN": { man: [mukul, girish, arnab, bimal], woman: [ritu, roopa, shalini, simran] },
  "mr-IN": { man: [mukul, soham, girish, nilesh, mukulMr], woman: [rupali, mrunal, ritu, simran, ishitaMr] },
  "gu-IN": { man: [girish, mukul, bhavik], woman: [simran, pooja, shalini] },
  "kn-IN": { man: [girish, chetan, mukul], woman: [ritu, suchitra, chaitra, simran] },
  "ml-IN": { man: [mukul, aravind, girish], woman: [ritu, simran, shalini] },
  "pa-IN": { man: [mukul, harpreet, jaspal, anand], woman: [ritu, shalini, simran] },
  "od-IN": { man: [mukul, girish, aravind], woman: [ritu, simran, shalini] },
  "en-IN": { man: [varun, rustom, aryaman, shubhEn, girishEn], woman: [aparna, neha, simran, aditi, chandrika] },
};

const manner: Record<string, string> = { narration: "Narrator", suspense: "Suspense", devotional: "Devotional", ads: "Adverts", latenight: "Late night", romantic: "Romantic", conversation: "Everyday", conversational: "Everyday", companion: "Friendly", stories: "Storyteller", banking: "Formal", character: "Character", audiobook: "Audiobook", documentary: "Documentary" };
/** What a voice was made for, in a word or two. */
export const mannerOf = (v: Voice) => manner[v.id.split("_")[2]] ?? "Everyday";
/** A short recording of each voice acting, made once by scripts/voice-previews.ts, so listening is free. */
export const previewOf = (language: Language, id: string) => `/voices/${language}/${id}.mp3`;
