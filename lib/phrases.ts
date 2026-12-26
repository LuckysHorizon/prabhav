/** Small words that belong to the word before or after them. A caption never breaks between the two if it can help it. */
const set = (text: string) => new Set(text.split(" "));
/** They lean on the word before, so no caption starts with one. */
const after = set([
  "का की के को से में पर ने तक भी ही है हैं हूँ था थे थी तो रहा रही रहे वाला वाली वाले लिए साथ", "ला ना चा ची चे ने आहे आहेत होता होती होते साठी मध्ये च",
  "থেকে জন্য সঙ্গে সাথে দিয়ে পর্যন্ত মধ্যে না নেই", "ના ની નું નો ને માં થી પર છે છીએ છું હતા હતું હતી માટે સાથે સુધી જ પણ", "ਦਾ ਦੀ ਦੇ ਨੂੰ ਨੇ ਤੋਂ ਵਿੱਚ ਵਿਚ ਤੇ ਹੈ ਹਨ ਹਾਂ ਸੀ ਲਈ ਨਾਲ ਤੱਕ ਵੀ ਹੀ",
  "ପାଇଁ ସହ ସହିତ ଠାରୁ ପର୍ଯ୍ୟନ୍ତ ମଧ୍ୟରେ ମଧ୍ୟ ଅଛି ନାହିଁ", "కోసం తో నుంచి నుండి వరకు లో కి కూడా గురించి మీద దగ్గర దగ్గరికి ఉంది ఉన్నాయి మాత్రం", "இருந்து வரை உடன் மூலம் பற்றி கூட மேல் இல்லை உள்ளது",
  "ಇಂದ ವರೆಗೆ ಜೊತೆ ಬಗ್ಗೆ ಮೇಲೆ ಕೂಡ ಇದೆ ಇಲ್ಲ", "നിന്ന് വരെ കൂടെ വേണ്ടി കുറിച്ച് മേൽ ഉണ്ട് ഇല്ല കൊണ്ട്", "کا کی کے کو سے میں پر نے تک بھی ہی ہے ہیں تھا تھی تھے لیے",
].join(" "));
/** They lead into the word after, so no caption ends with one. */
const before = set([
  "a an the of to in on at for from with by and or but if my your our his her their its is are was were we i that than there", "और या लेकिन मगर कि अगर एक यह वह बहुत", "आणि पण किंवा एक हा ही हे खूप", "এবং কিন্তু একটা একটি এই সেই যদি খুব", "અને એક આ તે બહુ",
  "ਅਤੇ ਪਰ ਜਾਂ ਇੱਕ ਇਹ ਬਹੁਤ ਜੇ", "ଏବଂ କିନ୍ତୁ ଗୋଟିଏ ଏହି ବହୁତ", "మరియు కానీ ఒక ఈ ఆ చాలా", "மற்றும் ஆனால் ஒரு இந்த அந்த ரொம்ப", "ಮತ್ತು ಆದರೆ ಒಂದು ಈ ಆ ತುಂಬಾ", "ഒരു ഈ ആ പക്ഷേ വളരെ", "اور لیکن ایک یہ وہ",
].join(" "));
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** True when a break between these two words would split a phrase. A comma or a full stop ends the phrase, so it never does. */
export const joined = (left: string, right: string) => !/[\p{P}]$/u.test(left) && (after.has(bare(right)) || before.has(bare(left)) || /^[₹$]?[\p{N}.,]+$/u.test(left));

const letters = new Intl.Segmenter("und", { granularity: "grapheme" });
/** How much room a word takes. One letter of an Indian script can be several characters, and is a little wider than an English one. */
export function roomOf(text: string) {
  let sum = 0;
  for (const { segment } of letters.segment(text)) sum += /^[\u0900-\u0dff]/.test(segment) ? 1.35 : 1;
  return sum;
}
