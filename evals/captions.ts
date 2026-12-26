// How good are our captions? Known scripts are spoken, heard by Saaras, laid out as captions, and scored.
//   record (costs about ₹10):  node --env-file=.env.local evals/captions.ts record
//   score (free):              node evals/captions.ts
// The speech is made by stock voices in a quiet room that doesn't exist, so real footage will score lower.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as e from "../lib/editor.ts";
import { hearWords } from "../lib/hear.ts";
import { lay, reads, score, type Take } from "../lib/bench.ts";
import { gaps } from "../lib/listen.ts";
import { speak } from "../lib/recast.ts";
import { Meter } from "../lib/sarvam.ts";
import { languageCodes, type Language } from "../lib/types.ts";
import { samples } from "../lib/voice.ts";
import { voices } from "../lib/voices.ts";

const scripts: Record<Language, string[]> = {
  "te-IN": ["ఈ రోజు మనం మా ఊరి చివర ఉన్న చిన్న టీ కొట్టు దగ్గరికి వెళ్తున్నాం.", "ఇక్కడ అల్లం టీ చాలా ఫేమస్, కానీ నాకు మాత్రం ఆయన చేసే ఉల్లిపాయ పకోడీ ఇంకా ఎక్కువ నచ్చుతుంది.", "వర్షం పడుతున్నప్పుడు ఇక్కడ కూర్చుని వేడి టీ తాగితే ఆ ఆనందమే వేరు.", "మీ ఊరిలో కూడా ఇలాంటి చోటు ఉంటే కామెంట్ చేయండి."],
  "hi-IN": ["आज हम अपने शहर की सबसे पुरानी चाय की दुकान पर जा रहे हैं।", "यहाँ की अदरक वाली चाय बहुत मशहूर है, लेकिन मुझे इनके प्याज़ के पकौड़े और भी ज़्यादा पसंद हैं।", "बारिश के मौसम में यहाँ बैठकर गरम चाय पीने का मज़ा ही कुछ और है।", "अगर आपके शहर में भी ऐसी कोई जगह है तो हमें ज़रूर बताइए।"],
  "ta-IN": ["இன்று நாம் எங்கள் ஊரின் மிகப் பழைய டீக்கடைக்குப் போகிறோம்.", "இங்கே இஞ்சி டீ ரொம்ப பிரபலம், ஆனால் எனக்கு இவர் செய்யும் வெங்காய பஜ்ஜி இன்னும் அதிகமாகப் பிடிக்கும்.", "மழை பெய்யும்போது இங்கே உட்கார்ந்து சூடான டீ குடிக்கும் சுகமே தனி.", "உங்கள் ஊரிலும் இப்படி ஒரு இடம் இருந்தால் கமெண்டில் சொல்லுங்கள்."],
  "bn-IN": ["আজ আমরা আমাদের শহরের সবচেয়ে পুরনো চায়ের দোকানে যাচ্ছি।", "এখানকার আদা চা খুব বিখ্যাত, কিন্তু আমার এদের পেঁয়াজের পকোড়া আরও বেশি ভালো লাগে।", "বৃষ্টির দিনে এখানে বসে গরম চা খাওয়ার আনন্দই আলাদা।", "আপনার শহরেও যদি এমন কোনো জায়গা থাকে তাহলে আমাদের অবশ্যই জানান।"],
  "mr-IN": ["आज आपण आपल्या गावातल्या सगळ्यात जुन्या चहाच्या दुकानात जात आहोत.", "इथला आल्याचा चहा खूप प्रसिद्ध आहे, पण मला त्यांची कांदा भजी अजून जास्त आवडतात.", "पावसात इथे बसून गरम चहा पिण्याची मजाच वेगळी आहे.", "तुमच्या गावातही अशी एखादी जागा असेल तर आम्हाला नक्की सांगा."],
  "gu-IN": ["આજે આપણે આપણા શહેરની સૌથી જૂની ચાની દુકાન પર જઈ રહ્યા છીએ.", "અહીંની આદુવાળી ચા બહુ પ્રખ્યાત છે, પણ મને એમના ડુંગળીના ભજિયા હજી વધારે ભાવે છે.", "વરસાદમાં અહીં બેસીને ગરમ ચા પીવાની મજા જ અલગ છે.", "તમારા શહેરમાં પણ આવી કોઈ જગ્યા હોય તો અમને જરૂર જણાવો."],
  "kn-IN": ["ಇವತ್ತು ನಾವು ನಮ್ಮ ಊರಿನ ತುಂಬಾ ಹಳೆಯ ಟೀ ಅಂಗಡಿಗೆ ಹೋಗುತ್ತಿದ್ದೇವೆ.", "ಇಲ್ಲಿನ ಶುಂಠಿ ಟೀ ತುಂಬಾ ಪ್ರಸಿದ್ಧ, ಆದರೆ ನನಗೆ ಇವರು ಮಾಡುವ ಈರುಳ್ಳಿ ಬಜ್ಜಿ ಇನ್ನೂ ಹೆಚ್ಚು ಇಷ್ಟ.", "ಮಳೆ ಬರುವಾಗ ಇಲ್ಲಿ ಕುಳಿತು ಬಿಸಿ ಟೀ ಕುಡಿಯುವ ಖುಷಿಯೇ ಬೇರೆ.", "ನಿಮ್ಮ ಊರಿನಲ್ಲಿ ಕೂಡ ಇಂತಹ ಜಾಗ ಇದ್ದರೆ ನಮಗೆ ಖಂಡಿತ ಹೇಳಿ."],
  "ml-IN": ["ഇന്ന് നമ്മൾ നമ്മുടെ നാട്ടിലെ ഏറ്റവും പഴയ ചായക്കടയിലേക്ക് പോവുകയാണ്.", "ഇവിടത്തെ ഇഞ്ചി ചായ വളരെ പ്രശസ്തമാണ്, പക്ഷേ എനിക്ക് ഇവരുടെ ഉള്ളി വട അതിലും കൂടുതൽ ഇഷ്ടമാണ്.", "മഴ പെയ്യുമ്പോൾ ഇവിടെ ഇരുന്ന് ചൂട് ചായ കുടിക്കുന്നതിന്റെ സുഖം വേറെയാണ്.", "നിങ്ങളുടെ നാട്ടിലും ഇങ്ങനെ ഒരു സ്ഥലം ഉണ്ടെങ്കിൽ ഞങ്ങളോട് പറയൂ."],
  "pa-IN": ["ਅੱਜ ਅਸੀਂ ਆਪਣੇ ਸ਼ਹਿਰ ਦੀ ਸਭ ਤੋਂ ਪੁਰਾਣੀ ਚਾਹ ਦੀ ਦੁਕਾਨ ਤੇ ਜਾ ਰਹੇ ਹਾਂ।", "ਇੱਥੇ ਦੀ ਅਦਰਕ ਵਾਲੀ ਚਾਹ ਬਹੁਤ ਮਸ਼ਹੂਰ ਹੈ, ਪਰ ਮੈਨੂੰ ਇਹਨਾਂ ਦੇ ਪਿਆਜ਼ ਦੇ ਪਕੌੜੇ ਹੋਰ ਵੀ ਜ਼ਿਆਦਾ ਪਸੰਦ ਹਨ।", "ਮੀਂਹ ਵਿੱਚ ਇੱਥੇ ਬੈਠ ਕੇ ਗਰਮ ਚਾਹ ਪੀਣ ਦਾ ਮਜ਼ਾ ਹੀ ਕੁਝ ਹੋਰ ਹੈ।", "ਜੇ ਤੁਹਾਡੇ ਸ਼ਹਿਰ ਵਿੱਚ ਵੀ ਕੋਈ ਅਜਿਹੀ ਥਾਂ ਹੈ ਤਾਂ ਸਾਨੂੰ ਜ਼ਰੂਰ ਦੱਸੋ।"],
  "od-IN": ["ଆଜି ଆମେ ଆମ ସହରର ସବୁଠାରୁ ପୁରୁଣା ଚା ଦୋକାନକୁ ଯାଉଛୁ।", "ଏଠାକାର ଅଦା ଚା ବହୁତ ପ୍ରସିଦ୍ଧ, କିନ୍ତୁ ମୋତେ ଏମାନଙ୍କ ପିଆଜ ପକୁଡ଼ି ଆହୁରି ବେଶି ଭଲ ଲାଗେ।", "ବର୍ଷା ଦିନେ ଏଠାରେ ବସି ଗରମ ଚା ପିଇବାର ମଜା ଅଲଗା।", "ଆପଣଙ୍କ ସହରରେ ମଧ୍ୟ ଏମିତି କୌଣସି ଜାଗା ଥିଲେ ଆମକୁ ନିଶ୍ଚୟ ଜଣାନ୍ତୁ।"],
  "en-IN": ["Today we are going to the oldest tea stall at the end of our street.", "The ginger tea here is famous, but I like the onion pakoras that he makes even more.", "When it rains, there is nothing better than sitting here with a hot glass of tea.", "If there is a place like this in your town, tell us about it in the comments."],
};
const file = "evals/captions.json", folder = "evals/results/captions";

if (process.argv[2] === "record") {
  mkdirSync(folder, { recursive: true });
  const meter = new Meter(), takes: Take[] = [];
  for (let i = 0; i < languageCodes.length; i += 3) await Promise.all(languageCodes.slice(i, i + 3).map(async (language, k) => {
    const speaker = (i + k) % 2 ? "man" : "woman", at = `${folder}/${language}.wav`;
    const sound = samples(existsSync(at) ? readFileSync(at) : await (async () => {
      const { audio } = await speak({ lines: scripts[language].map((text) => ({ text, emotion: "warm" as const })), language, speaker, voice: voices[language][speaker][0].id }, meter);
      writeFileSync(at, audio); return audio;
    })());
    // Saaras is not told the language, just as in the editor.
    const heard = await hearWords(sound, 24000, meter);
    if (heard.language !== language) console.log(language, "was taken for", heard.language);
    const quiet = gaps(sound).filter(([from, to]) => to - from >= 0.2 && to < sound.length / 48000 - 0.1).map(([, to]) => to);
    takes.push({ language, said: scripts[language].join(" "), seconds: e.round(sound.length / 48000), words: heard.words.map((w) => ({ ...w, start: e.round(w.start), end: e.round(w.end) })), onsets: quiet.map(e.round) });
  }));
  writeFileSync(file, JSON.stringify(languageCodes.map((l) => takes.find((t) => t.language === l)), null, 1));
  console.log(`Rs ${meter.rupees.toFixed(2)}`);
}

const takes: Take[] = JSON.parse(readFileSync(file, "utf8")), all = score(takes);
for (const s of all.each) console.log(s.language, `words off ${s.off}/${s.words}`, `letters off ${s.lettersOff}/${s.letters}`, `starts ${s.starts.join(" ")}`);
console.log(`words ${all.right.toFixed(1)}% right of ${all.words}, letters ${all.letters.toFixed(1)}% right, ${all.inFrame} of ${all.starts.length} starts within a frame, middle ${all.middle} ms, ${all.seconds} s of speech`);
console.log(reads(takes));
if (process.argv.includes("--show")) for (const t of takes) console.log(t.language, lay(t).map((c) => c.text).join(" | "));
