import { randomInt } from "node:crypto";
import { seal, sealed } from "./sign.ts";
import { languageCodes, type Language } from "./types.ts";

/**
 * An actor lends their voice by saying so, in the same recording the voice is copied from.
 * Three words picked at random show that it was recorded now, not taken from a film.
 */
const scripts: Record<Language, { /** The same permission, for the speaker's own videos in any language. */ video: (words: string[]) => string; say: (words: string[]) => string; words: string[] }> = {
  "te-IN": {
    video: (w) => `ఇది నా సొంత గొంతు. నా వీడియోల కోసం, ఏ భాషలోనైనా మాట్లాడేలా, నా గొంతుకి AI కాపీ తయారు చేయడానికి నేను ఒప్పుకుంటున్నాను. నా మాటలు: ${w.join(", ")}.`,
    say: (w) => `ఇది నా సొంత గొంతు. ఈ సీన్ కోసం నా గొంతుకి AI కాపీ తయారు చేయడానికి నేను ఒప్పుకుంటున్నాను. నా మాటలు: ${w.join(", ")}. రండి, ఈ సీన్‌కి ప్రాణం పోద్దాం.`,
    words: ["గొడుగు", "నది", "దీపం", "కిటికీ", "మామిడి", "రైలు", "వర్షం", "ఏనుగు", "తలుపు", "చందమామ", "పడవ", "గంట"],
  },
  "hi-IN": {
    video: (w) => `यह मेरी अपनी आवाज़ है। मुझे मंज़ूर है कि मेरे वीडियो के लिए, किसी भी भाषा में बोलने के लिए, मेरी आवाज़ की AI कॉपी बनाई जाए। मेरे शब्द हैं: ${w.join(", ")}।`,
    say: (w) => `यह मेरी अपनी आवाज़ है। मुझे मंज़ूर है कि इस सीन के लिए मेरी आवाज़ की AI कॉपी बनाई जाए। मेरे शब्द हैं: ${w.join(", ")}। चलिए, इस सीन में जान डालते हैं।`,
    words: ["छाता", "नदी", "दीपक", "खिड़की", "आम", "रेलगाड़ी", "बारिश", "हाथी", "दरवाज़ा", "चाँद", "नाव", "घंटी"],
  },
  "ta-IN": {
    video: (w) => `இது என்னோட சொந்த குரல். என் வீடியோக்களுக்காக, எந்த மொழியிலும் பேச, என் குரலோட AI காப்பி உருவாக்க நான் சம்மதிக்கிறேன். என் வார்த்தைகள்: ${w.join(", ")}.`,
    say: (w) => `இது என்னோட சொந்த குரல். இந்த சீனுக்காக என் குரலோட AI காப்பி உருவாக்க நான் சம்மதிக்கிறேன். என் வார்த்தைகள்: ${w.join(", ")}. வாங்க, இந்த சீனுக்கு உயிர் கொடுப்போம்.`,
    words: ["குடை", "நதி", "விளக்கு", "ஜன்னல்", "மாம்பழம்", "ரயில்", "மழை", "யானை", "கதவு", "நிலா", "படகு", "மணி"],
  },
  "bn-IN": {
    video: (w) => `এটা আমার নিজের গলা। আমার ভিডিওর জন্য, যেকোনো ভাষায় কথা বলতে, আমার গলার একটা AI কপি বানাতে আমি রাজি। আমার শব্দগুলো হল: ${w.join(", ")}।`,
    say: (w) => `এটা আমার নিজের গলা। এই সিনের জন্য আমার গলার একটা AI কপি বানাতে আমি রাজি। আমার শব্দগুলো হল: ${w.join(", ")}।`,
    words: ["ছাতা", "নদী", "প্রদীপ", "জানলা", "আম", "ট্রেন", "বৃষ্টি", "হাতি", "দরজা", "চাঁদ", "নৌকা", "ঘণ্টা"],
  },
  "mr-IN": {
    video: (w) => `हा माझा स्वतःचा आवाज आहे. माझ्या व्हिडिओंसाठी, कोणत्याही भाषेत बोलण्यासाठी, माझ्या आवाजाची AI कॉपी बनवायला माझी संमती आहे. माझे शब्द आहेत: ${w.join(", ")}.`,
    say: (w) => `हा माझा स्वतःचा आवाज आहे. या सीनसाठी माझ्या आवाजाची AI कॉपी बनवायला माझी संमती आहे. माझे शब्द आहेत: ${w.join(", ")}.`,
    words: ["छत्री", "नदी", "दिवा", "खिडकी", "आंबा", "रेल्वे", "पाऊस", "हत्ती", "दरवाजा", "चंद्र", "होडी", "घंटा"],
  },
  "gu-IN": {
    video: (w) => `આ મારો પોતાનો અવાજ છે. મારા વીડિયો માટે, કોઈ પણ ભાષામાં બોલવા માટે, મારા અવાજની AI કોપી બનાવવા હું સંમત છું. મારા શબ્દો છે: ${w.join(", ")}.`,
    say: (w) => `આ મારો પોતાનો અવાજ છે. આ સીન માટે મારા અવાજની AI કોપી બનાવવા હું સંમત છું. મારા શબ્દો છે: ${w.join(", ")}.`,
    words: ["છત્રી", "નદી", "દીવો", "બારી", "કેરી", "ટ્રેન", "વરસાદ", "હાથી", "દરવાજો", "ચાંદો", "હોડી", "ઘંટ"],
  },
  "kn-IN": {
    video: (w) => `ಇದು ನನ್ನ ಸ್ವಂತ ಧ್ವನಿ. ನನ್ನ ವೀಡಿಯೊಗಳಿಗಾಗಿ, ಯಾವುದೇ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು, ನನ್ನ ಧ್ವನಿಯ AI ಕಾಪಿ ಮಾಡಲು ನಾನು ಒಪ್ಪುತ್ತೇನೆ. ನನ್ನ ಪದಗಳು: ${w.join(", ")}.`,
    say: (w) => `ಇದು ನನ್ನ ಸ್ವಂತ ಧ್ವನಿ. ಈ ಸೀನ್‌ಗಾಗಿ ನನ್ನ ಧ್ವನಿಯ AI ಕಾಪಿ ಮಾಡಲು ನಾನು ಒಪ್ಪುತ್ತೇನೆ. ನನ್ನ ಪದಗಳು: ${w.join(", ")}.`,
    words: ["ಕೊಡೆ", "ನದಿ", "ದೀಪ", "ಕಿಟಕಿ", "ಮಾವು", "ರೈಲು", "ಮಳೆ", "ಆನೆ", "ಬಾಗಿಲು", "ಚಂದ್ರ", "ದೋಣಿ", "ಗಂಟೆ"],
  },
  "ml-IN": {
    video: (w) => `ഇത് എന്റെ സ്വന്തം ശബ്ദമാണ്. എന്റെ വീഡിയോകൾക്കു വേണ്ടി, ഏതു ഭാഷയിലും സംസാരിക്കാൻ, എന്റെ ശബ്ദത്തിന്റെ AI കോപ്പി ഉണ്ടാക്കാൻ ഞാൻ സമ്മതിക്കുന്നു. എന്റെ വാക്കുകൾ: ${w.join(", ")}.`,
    say: (w) => `ഇത് എന്റെ സ്വന്തം ശബ്ദമാണ്. ഈ സീനിനു വേണ്ടി എന്റെ ശബ്ദത്തിന്റെ AI കോപ്പി ഉണ്ടാക്കാൻ ഞാൻ സമ്മതിക്കുന്നു. എന്റെ വാക്കുകൾ: ${w.join(", ")}.`,
    words: ["കുട", "പുഴ", "വിളക്ക്", "ജനൽ", "മാമ്പഴം", "ട്രെയിൻ", "മഴ", "ആന", "വാതിൽ", "ചന്ദ്രൻ", "വഞ്ചി", "മണി"],
  },
  "pa-IN": {
    video: (w) => `ਇਹ ਮੇਰੀ ਆਪਣੀ ਆਵਾਜ਼ ਹੈ। ਮੈਂ ਸਹਿਮਤ ਹਾਂ ਕਿ ਮੇਰੇ ਵੀਡੀਓ ਲਈ, ਕਿਸੇ ਵੀ ਭਾਸ਼ਾ ਵਿੱਚ ਬੋਲਣ ਲਈ, ਮੇਰੀ ਆਵਾਜ਼ ਦੀ AI ਕਾਪੀ ਬਣਾਈ ਜਾਵੇ। ਮੇਰੇ ਸ਼ਬਦ ਹਨ: ${w.join(", ")}।`,
    say: (w) => `ਇਹ ਮੇਰੀ ਆਪਣੀ ਆਵਾਜ਼ ਹੈ। ਮੈਂ ਸਹਿਮਤ ਹਾਂ ਕਿ ਇਸ ਸੀਨ ਲਈ ਮੇਰੀ ਆਵਾਜ਼ ਦੀ AI ਕਾਪੀ ਬਣਾਈ ਜਾਵੇ। ਮੇਰੇ ਸ਼ਬਦ ਹਨ: ${w.join(", ")}।`,
    words: ["ਛਤਰੀ", "ਨਦੀ", "ਦੀਵਾ", "ਖਿੜਕੀ", "ਅੰਬ", "ਰੇਲਗੱਡੀ", "ਮੀਂਹ", "ਹਾਥੀ", "ਦਰਵਾਜ਼ਾ", "ਚੰਨ", "ਕਿਸ਼ਤੀ", "ਘੰਟੀ"],
  },
  "od-IN": {
    video: (w) => `ଏହା ମୋର ନିଜ ସ୍ୱର। ମୋ ଭିଡିଓ ପାଇଁ, ଯେକୌଣସି ଭାଷାରେ କହିବାକୁ, ମୋ ସ୍ୱରର AI କପି ତିଆରି କରିବାକୁ ମୁଁ ରାଜି। ମୋର ଶବ୍ଦଗୁଡ଼ିକ ହେଲା: ${w.join(", ")}।`,
    say: (w) => `ଏହା ମୋର ନିଜ ସ୍ୱର। ଏହି ସିନ୍ ପାଇଁ ମୋ ସ୍ୱରର AI କପି ତିଆରି କରିବାକୁ ମୁଁ ରାଜି। ମୋର ଶବ୍ଦଗୁଡ଼ିକ ହେଲା: ${w.join(", ")}।`,
    words: ["ଛତା", "ନଦୀ", "ଦୀପ", "ଝରକା", "ଆମ୍ବ", "ଟ୍ରେନ୍", "ବର୍ଷା", "ହାତୀ", "କବାଟ", "ଜହ୍ନ", "ଡଙ୍ଗା", "ଘଣ୍ଟି"],
  },
  "en-IN": {
    video: (w) => `This is my own voice. I agree to an AI copy of my voice being made for my videos, speaking any language. My words are ${w.join(", ")}.`,
    say: (w) => `This is my own voice. I agree to an AI copy of my voice being made for this scene. My words are ${w.join(", ")}. Come, let's bring this scene to life.`,
    words: ["umbrella", "river", "lamp", "window", "mango", "train", "garden", "elephant", "door", "moon", "boat", "bell"],
  },
};

/** What the voice may be used for. Permission for one is not permission for the other. */
export const uses = ["scene", "video", "message"] as const;
export type Use = (typeof uses)[number];
/** The same permission, said for messages in place of videos. */
const forMessages: Record<Language, [string, string]> = {
  "te-IN": ["నా వీడియోల కోసం", "నా మెసేజ్‌ల కోసం"], "hi-IN": ["मेरे वीडियो के लिए", "मेरे मैसेज के लिए"], "ta-IN": ["என் வீடியோக்களுக்காக", "என் மெசேஜ்களுக்காக"],
  "bn-IN": ["আমার ভিডিওর জন্য", "আমার মেসেজের জন্য"], "mr-IN": ["माझ्या व्हिडिओंसाठी", "माझ्या मेसेजसाठी"], "gu-IN": ["મારા વીડિયો માટે", "મારા મેસેજ માટે"],
  "kn-IN": ["ನನ್ನ ವೀಡಿಯೊಗಳಿಗಾಗಿ", "ನನ್ನ ಮೆಸೇಜ್‌ಗಳಿಗಾಗಿ"], "ml-IN": ["എന്റെ വീഡിയോകൾക്കു വേണ്ടി", "എന്റെ മെസേജുകൾക്കു വേണ്ടി"], "pa-IN": ["ਮੇਰੇ ਵੀਡੀਓ ਲਈ", "ਮੇਰੇ ਮੈਸੇਜ ਲਈ"],
  "od-IN": ["ମୋ ଭିଡିଓ ପାଇଁ", "ମୋ ମେସେଜ୍ ପାଇଁ"], "en-IN": ["for my videos", "for my messages"],
};
const ask = (language: Language, use: Use, words: string[]) =>
  use === "scene" ? scripts[language].say(words) : use === "video" ? scripts[language].video(words) : scripts[language].video(words).replace(...forMessages[language]);

/** What to read, and a ticket that proves we asked for exactly these words. "language.use.words.expiry.signature" */
export function invite(language: Language, use: Use = "scene", now = Date.now()) {
  const left = scripts[language].words.map((_, i) => i);
  const picked = [0, 1, 2].map(() => left.splice(randomInt(left.length), 1)[0]).join("-");
  const until = now + 10 * 60_000;
  const { words } = scripts[language];
  return {
    text: ask(language, use, picked.split("-").map((i) => words[Number(i)])),
    ticket: [language, use, picked, until, seal("consent", language, use, picked, until)].join("."),
  };
}

export function readTicket(ticket: string, now = Date.now()) {
  const [code = "", want = "", picked = "", until = "", signature = ""] = ticket.split(".");
  const language = languageCodes.find((l) => l === code), use = uses.find((u) => u === want);
  if (!language || !use || !(Number(until) > now) || !sealed(signature, "consent", language, use, picked, Number(until))) return null;
  const { words } = scripts[language];
  const chosen = picked.split("-").map((i) => words[Number(i)]);
  return { language, use, words: chosen, text: ask(language, use, chosen) };
}

export const plain = (text: string) =>
  text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
export const near = (a: string, b: string) => distance(a, b) <= Math.floor(Math.max(a.length, b.length) / 4);

/** True when the recording really says the permission and all three words. Small mishearings are allowed. */
export function agrees(heard: string, asked: { words: string[]; text: string }) {
  const spoken = plain(heard).split(" ");
  const wanted = plain(asked.text).split(" ");
  // The random words are checked by themselves, so they don't count towards the sentence.
  const chosen = asked.words.map(plain);
  const sentence = wanted.filter((w) => !chosen.includes(w));
  const said = sentence.filter((w) => spoken.some((s) => near(s, w))).length;
  return chosen.every((w) => spoken.some((s) => near(s, w))) && said / sentence.length >= 0.7;
}
