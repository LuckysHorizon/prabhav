import type { Language } from "./types.ts";

/**
 * How people speak in different places, as pairs: the everyday form, then the local one.
 * Research on writing in dialects with language models found that matched pairs in the prompt help far more
 * than loose samples (arXiv 2512.14179), and that rules, words and a final check work together (arXiv 2511.21761).
 * `towns` lets us offer the right speech when a scene names a place.
 */
type Place = { name: string; pairs: [string, string][]; feel: string; towns: string[] };

export const places = {
  telangana: {
    name: "Telangana",
    pairs: [
      ["వచ్చాడు", "వచ్చిండు"], ["పోయాడు", "పోయిండు"], ["ఉన్నాడు", "ఉన్నడు"], ["చేశాను", "చేసిన"], ["వస్తాను", "వస్త"],
      ["ఇవ్వడం లేదు", "ఇస్తలేను"], ["చెప్పలేదు", "చెప్పలే"], ["వెళ్ళాలి", "పోవాలె"], ["చెప్పాలి", "చెప్పాలె"], ["చేస్తావా", "చేస్తవా"],
      ["ఏమిటి", "ఏంది"], ["ఎక్కడ", "ఏడ"], ["అక్కడ", "ఆడ"], ["ఇక్కడ", "ఈడ"], ["అలా", "గట్ల"], ["ఇలా", "గిట్ల"], ["దగ్గర", "కాడ"],
      ["తెలియదు", "తెల్వదు"], ["ఊరిలో", "ఊర్ల"], ["జాగ్రత్త", "పైలం"], ["దాహం", "దూప"], ["డబ్బు", "పైసలు"], ["త్వరగా", "జల్ది"],
      ["గొడవ", "లొల్లి"], ["దారి", "తొవ్వ"], ["అబ్బాయి", "పోరడు"], ["అమ్మాయి", "పోరి"], ["నాన్న", "నాయిన"],
    ],
    feel: "Direct and warm, with clipped endings. An elder calls any younger person బిడ్డ.",
    towns: ["telangana", "తెలంగాణ", "karimnagar", "కరీంనగర్", "warangal", "వరంగల్", "nizamabad", "నిజామాబాద్", "adilabad", "ఆదిలాబాద్", "khammam", "ఖమ్మం", "nalgonda", "నల్గొండ", "siddipet", "సిద్దిపేట", "mahabubnagar", "మహబూబ్‌నగర్"],
  },
  rayalaseema: {
    name: "Rayalaseema",
    pairs: [
      ["వచ్చాడు", "వచ్చినాడు"], ["పోయాడు", "పోయినాడు"], ["చెప్పాను", "చెప్పినా"], ["వస్తున్నాడు", "వస్తాండాడు"], ["చేస్తున్నాను", "చేస్తాండా"],
      ["ఉంది", "ఉండాది"], ["ఉన్నాడు", "ఉండాడు"], ["ఏమిటి", "ఏంది"], ["ఎక్కడ", "యాడ"], ["అక్కడ", "ఆడ"], ["ఇక్కడ", "ఈడ"],
      ["అలా", "అట్లా"], ["ఇలా", "ఇట్లా"], ["మౌనంగా", "గమ్మున"], ["త్వరగా", "బిర్నా"], ["రోజు", "దినం"], ["గొడవ", "కొట్లాట"], ["దగ్గర", "కాడ"],
    ],
    feel: "Slow, heavy and exact. Few words, and every one is meant. అబ్బా or అన్నా may end a sentence.",
    towns: ["rayalaseema", "రాయలసీమ", "kadapa", "కడప", "kurnool", "కర్నూలు", "anantapur", "అనంతపురం", "chittoor", "చిత్తూరు", "tirupati", "తిరుపతి"],
  },
  godavari: {
    name: "Godavari",
    pairs: [
      ["వస్తాను", "వత్తాను"], ["చేస్తాను", "చేత్తాను"], ["వెళ్ళాడు", "ఎల్లాడు"], ["వెళ్తాను", "ఎల్తాను"], ["ఏమండీ", "ఏవండీ"],
      ["ఏమిటండీ", "ఏటండీ"], ["అవునండి", "ఆయ్"], ["లేదు", "లేదండి"], ["వచ్చారు", "వచ్చారండి"], ["అలాగే", "అలాగేనండి"], ["వెటకారం", "ఎటకారం"],
    ],
    feel: "Musical and unhurried. అండి ends almost everything, even an insult, and the politeness is where the sting hides.",
    towns: ["godavari", "గోదావరి", "rajahmundry", "రాజమండ్రి", "kakinada", "కాకినాడ", "bhimavaram", "భీమవరం", "amalapuram", "అమలాపురం", "konaseema", "కోనసీమ", "eluru", "ఏలూరు"],
  },
  uttarandhra: {
    name: "Uttarandhra",
    pairs: [
      ["ఏమిటి", "ఏటి"], ["ఎందుకు", "ఎందుకేటి"], ["వస్తాను", "వత్తాను"], ["చేస్తాను", "సేత్తాను"], ["చెప్పు", "సెప్పు"], ["వెళ్ళిపోయాడు", "ఎల్లిపోనాడు"],
      ["వచ్చాడు", "వచ్చినాడు"], ["నేను", "నాను"], ["అమ్మాయి", "గుంట"], ["అబ్బాయి", "గుంటడు"], ["ఏమీ లేదు", "ఏటీ నేదు"], ["లేదు", "నేదు"], ["మరి ఏమిటి", "మరేటి"],
    ],
    feel: "Quick and lilting, rising at the end, with real tenderness under the teasing.",
    towns: ["uttarandhra", "ఉత్తరాంధ్ర", "srikakulam", "శ్రీకాకుళం", "vizianagaram", "విజయనగరం", "visakhapatnam", "విశాఖ", "vizag", "వైజాగ్"],
  },
  mumbai: {
    name: "Mumbai",
    pairs: [
      ["मैं जाता हूँ", "अपुन जाता है"], ["मैं", "अपुन"], ["मुझे", "मेरेको"], ["तुझे", "तेरेको"], ["यहीं", "इधरिच"], ["वहीं", "उधरिच"], ["यहाँ", "इधर"],
      ["ऐसा मत करना", "ऐसा नहीं करने का"], ["बोलना मत", "बोलने का नहीं"], ["क्या हुआ", "क्या हुआ रे"], ["भाई", "भाय"], ["दोस्त", "भिडू"],
      ["झगड़ा", "लफड़ा"], ["बेफ़िक्र", "बिंदास"], ["बढ़िया", "झकास"],
    ],
    feel: "Fast, flat and unimpressed. The threat is said as if it were ordinary business.",
    towns: ["mumbai", "मुंबई", "bombay", "बंबई", "dharavi", "धारावी", "dongri", "डोंगरी", "chawl", "चॉल"],
  },
  haryana: {
    name: "Haryana",
    pairs: [
      ["है", "सै"], ["हैं", "सैं"], ["मुझे", "मन्नै"], ["तुझे", "तन्नै"], ["क्या", "के"], ["कहाँ", "कड़ै"], ["यहाँ", "अड़ै"], ["नहीं", "कोनी"],
      ["बहुत", "घणा"], ["अपना", "आपणा"], ["लड़का", "छोरा"], ["लड़की", "छोरी"], ["जा रहा है", "जाण लाग रह्या सै"], ["हमारा", "म्हारा"], ["तुम्हारा", "थारा"],
    ],
    feel: "Blunt, dry and loud-hearted. Humour with a straight face, and no word is softened.",
    towns: ["haryana", "हरियाणा", "rohtak", "रोहतक", "hisar", "हिसार", "bhiwani", "भिवानी", "jind", "जींद", "sonipat", "सोनीपत", "akhada", "अखाड़ा"],
  },
  uttarpradesh: {
    name: "Kanpur and Lucknow",
    pairs: [
      ["मैं", "हम"], ["मेरा", "हमारा"], ["मैं बता रहा हूँ", "हम बता रहे हैं"], ["क्यों", "काहे"], ["क्या", "का"], ["थोड़ा", "तनिक"],
      ["यार", "अमाँ यार"], ["दोस्त", "गुरू"], ["रौब", "भौकाल"], ["फ़ालतू बातें", "बकैती"], ["थप्पड़", "कंटाप"], ["एकदम ठीक", "चौकस"],
    ],
    feel: "A storyteller's swagger. हम for oneself, long courteous build-up, then a sudden drop.",
    towns: ["kanpur", "कानपुर", "lucknow", "लखनऊ", "uttar pradesh", "उत्तर प्रदेश", "unnao", "उन्नाव", "ayodhya", "अयोध्या"],
  },
  bihar: {
    name: "Bihar",
    pairs: [
      ["मैं", "हम"], ["मैंने कहा", "हम बोले"], ["मैंने देखा", "हम देखे"], ["क्या", "का"], ["क्यों", "काहे"], ["समझे", "बूझे"], ["थोड़ा", "तनी"],
      ["बहुत", "ढेर"], ["लड़का", "लड़कवा"], ["बच्चे", "बच्चा सब"], ["सुनो भैया", "ए भइया"], ["आप", "आप"],
    ],
    feel: "Proud and respectful in form. ने is usually dropped. आप can carry a warning as easily as respect.",
    towns: ["bihar", "बिहार", "patna", "पटना", "gaya", "गया जिला", "muzaffarpur", "मुज़फ़्फ़रपुर", "bhagalpur", "भागलपुर", "siwan", "सिवान", "purvanchal", "पूर्वांचल"],
  },
  hyderabad: {
    name: "Hyderabad",
    pairs: [
      ["हाँ", "हौ"], ["मत करो", "नक्को करो"], ["नहीं चाहिए", "नक्को"], ["क्यों", "काइकू"], ["मुझे", "मेरेकू"], ["तुझे", "तेरेकू"], ["मुझे वह चाहिए", "मेरेकू वो होना"],
      ["लोग", "लोगाँ"], ["बातें", "बाताँ"], ["वह", "उने"], ["यह", "इने"], ["जा रहा हूँ", "जारूँ"], ["आ रहे हैं", "आरें"], ["कहते हैं", "कते"], ["यहीं", "यहींच"],
    ],
    feel: "Lazy, teasing and quick to turn. मियाँ softens it, and then the line bites.",
    towns: ["hyderabad", "हैदराबाद", "charminar", "चारमीनार", "old city", "secunderabad", "सिकंदराबाद"],
  },
  chennai: {
    name: "Chennai",
    pairs: [
      ["என்ன", "இன்னா"], ["எதுக்கு", "இன்னாத்துக்கு"], ["இருக்கு", "கீது"], ["இருக்கே", "கீறே"], ["கூட்டிக்கிட்டு", "இட்டுகினு"], ["சொல்லிக்கிட்டு", "சொல்லிகினு"],
      ["உட்காரு", "குந்து"], ["அங்க", "அந்தாண்ட"], ["இங்க", "இந்தாண்ட"], ["சும்மா இரு", "கம்முனு இரு"], ["கோபம்", "காண்டு"], ["அப்பா", "நைனா"], ["பயம்", "மெர்சல்"],
    ],
    feel: "Streetwise and quick, with a grin that is half a dare.",
    towns: ["chennai", "சென்னை", "madras", "மெட்ராஸ்", "royapuram", "ராயபுரம்", "vyasarpadi", "வியாசர்பாடி", "kasimedu", "காசிமேடு"],
  },
  kongu: {
    name: "Kongu (Coimbatore)",
    pairs: [
      ["வாங்க", "வாங்"], ["சொல்லுங்க", "சொல்லுங்"], ["இல்லீங்க", "இல்லீங்"], ["என்னங்க", "ஏனுங்"], ["என்னோட", "என்ற"], ["உன்னோட", "உன்ற"],
      ["வரணும்", "வரோணும்"], ["போகணும்", "போகோணும்"], ["அதிகம்", "எச்சு"], ["சண்டை", "ஓரியாட்டம்"], ["தொந்தரவு", "சடவு"], ["பொண்ணு", "அம்மிணி"], ["அவனை மாதிரி", "அவனாட்ட"],
    ],
    feel: "Gentle and respectful even in anger. கண்ணு and சாமி soften a hard line, which makes it harder.",
    towns: ["kongu", "கொங்கு", "coimbatore", "கோயம்புத்தூர்", "கோவை", "erode", "ஈரோடு", "tiruppur", "திருப்பூர்", "pollachi", "பொள்ளாச்சி", "salem", "சேலம்"],
  },
  madurai: {
    name: "Madurai",
    pairs: [
      ["வந்தாங்க", "வந்தாய்ங்க"], ["போறாங்க", "போறாய்ங்க"], ["அவங்க", "அவய்ங்க"], ["எவ்வளவு", "எம்புட்டு"], ["இவ்வளவு", "இம்புட்டு"], ["எங்க", "எங்கிட்டு"], ["அங்க", "அங்கிட்டு"],
      ["இங்க", "இங்கிட்டு"], ["கவனமா", "சூதானமா"], ["சீக்கிரமா", "வெள்ளன"], ["மெதுவா", "பைய"], ["மேல", "ஒசக்க"], ["சொல்றோம் இல்ல", "சொல்றம்ல"],
    ],
    feel: "Bold and rhythmic, the voice of a man with his whole street behind him.",
    towns: ["madurai", "மதுரை", "usilampatti", "உசிலம்பட்டி", "theni", "தேனி", "dindigul", "திண்டுக்கல்", "ramanathapuram", "ராமநாதபுரம்"],
  },
  nellai: {
    name: "Tirunelveli",
    pairs: [
      ["சொல்றேன்", "சொல்லுதேன்"], ["வர்றேன்", "வருதேன்"], ["நிக்கிறான்", "நிக்கான்"], ["வர்றீங்களா", "வருதியளா"], ["எப்ப வர்ற", "எப்ப வருத"], ["சொல்றான்", "சொல்லுதான்"],
      ["என்னடா", "என்னலே"], ["நண்பா", "மக்கா"], ["அண்ணா", "அண்ணாச்சி"], ["இங்க", "இங்கன"], ["வேலை", "சோலி"], ["அப்புறம்", "பொறவு"], ["மெதுவா", "பைய"],
    ],
    feel: "Sing-song and sharp. லே can be love or a slap, and only the voice decides.",
    towns: ["tirunelveli", "திருநெல்வேலி", "நெல்லை", "nellai", "thoothukudi", "தூத்துக்குடி", "tenkasi", "தென்காசி", "nagercoil", "நாகர்கோவில்"],
  },
} as const satisfies Record<string, Place>;

export type PlaceId = keyof typeof places | "everyday";
export const placeIds = ["everyday", ...Object.keys(places)] as [PlaceId, ...PlaceId[]];

export const placesIn: Record<Language, (keyof typeof places)[]> = {
  "te-IN": ["telangana", "rayalaseema", "godavari", "uttarandhra"],
  "hi-IN": ["mumbai", "haryana", "uttarpradesh", "bihar", "hyderabad"],
  "ta-IN": ["chennai", "kongu", "madurai", "nellai"],
  // Everyday speech only, until each region's speech has been researched like the ones above.
  "en-IN": [], "bn-IN": [], "mr-IN": [], "gu-IN": [], "kn-IN": [], "ml-IN": [], "pa-IN": [], "od-IN": [],
};

const known = (language: Language, id: PlaceId): Place | undefined =>
  id !== "everyday" && placesIn[language].includes(id) ? places[id] : undefined;

/** What the writers and the script editor are told about the speech of a place. Empty for everyday speech. */
export function speech(language: Language, id: PlaceId) {
  const place = known(language, id);
  if (!place) return "";
  return `Speech: the character is from ${place.name} and talks like it.
Everyday form = how they say it: ${place.pairs.filter(([a, b]) => a !== b).map(([a, b]) => `${a} = ${b}`).join("; ")}.
${place.feel}
Follow these patterns for other words too. Let the place live in verb endings and small words, two to four in a line, so the whole state still understands it. Never mix in another region's forms. This is how a respected person speaks at home, never a joke about how they speak.`;
}

/** Said last, because what comes last is followed best. */
export function reminder(language: Language, id: PlaceId) {
  const place = known(language, id);
  return place ? `Every line must sound like ${place.name}: use at least two of the local forms above, above all in the verb. In the "facts:" row, also list the local forms you will use.` : "";
}

/** How many local forms a line really uses. */
export function flavour(text: string, language: Language, id: PlaceId) {
  const place = known(language, id);
  if (!place) return 0;
  const said = ` ${text.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")} `;
  return new Set(place.pairs.filter(([a, b]) => a !== b && said.includes(` ${b} `)).map(([, b]) => b)).size;
}

/** Notices when a scene names a place whose speech we know. */
export function placeIn(scene: string, language: Language): keyof typeof places | undefined {
  const text = scene.toLowerCase();
  return placesIn[language].find((id) => (places[id].towns as readonly string[]).some((town) =>
    /^[a-z ]+$/.test(town) ? new RegExp(`\\b${town}\\b`).test(text) : text.includes(town)));
}

/** What an audience comes for in each kind of film. */
export const moods = {
  any: { name: "Any film", guide: "" },
  mass: { name: "Mass action", guide: "The crowd is waiting to whistle. The hero stays calmer than everyone else. Build a pause just before the turn, and end on a word they can shout back. Confidence comes from what the character knows, never from boasting about strength." },
  family: { name: "Family drama", guide: "Love is said through food, money, clothes, travel and scolding, never named. The line should make people think of their own parents. Restraint hurts more than tears." },
  romance: { name: "Romance", guide: "Nobody says love. The line is about something small these two share, and both know what it really means. Shy, playful or aching, never a compliment about looks." },
  comedy: { name: "Comedy", guide: "The character is completely serious. The laugh comes from hard logic applied to a silly thing, or from saying the truth everybody avoids. Set it up plainly and put the surprise on the last word." },
  thriller: { name: "Thriller", guide: "The line lets slip that the speaker knows more than they should. Ordinary words, wrong moment. Leave the audience with a question." },
  village: { name: "Village story", guide: "Fields, cattle, wells, debts, festivals and weather are how these people think. Plain words with dignity. The honour of a family or a village may be at stake, but show it through one concrete thing." },
  period: { name: "Period film", guide: "No modern words and no English. Formal respect between ranks, and fewer words than today. Keep it speakable: grand in thought, simple in language." },
} as const;
export type Mood = keyof typeof moods;
export const moodIds = Object.keys(moods) as [Mood, ...Mood[]];
