import { mkdirSync, writeFileSync } from "node:fs";
import { Meter } from "../lib/sarvam.ts";
import { speak } from "../lib/recast.ts";
import { narrations, stretch, trim, type Narration } from "../lib/revoice.ts";
import { arrange } from "../lib/describe.ts";
import { voices } from "../lib/voices.ts";
import { rate, samples, wav } from "../lib/voice.ts";
import { hearWords } from "../lib/hear.ts";

if (!process.env.SARVAM_TTS_MODEL?.trim() || process.env.SARVAM_TTS_MODEL === process.env.SARVAM_TTS_BACKUP_MODEL) throw Error("Beta required");
const meter = new Meter();
async function record(text: string, narration?: Narration) {
  const speaker = narration ? "woman" : "man";
  const result = await speak({language:"hi-IN", speaker, voice: voices["hi-IN"][speaker][0].id,
    lines:[{text,emotion:"warm"}], narration}, meter);
  if (result.usedBackup) throw Error("Backup excluded");
  const pcm = samples(result.audio);
  console.log(narration ?? "Dialogue", "aligned", result.matched);
  return trim(Float32Array.from(new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length/2), x => x/32768), rate);
}
const dialogue = await record("आपकी चाय तैयार है।");
const dir = "public/narration";
mkdirSync(dir,{recursive:true});
const timings: Partial<Record<Narration,number>> = {};
for (const style of narrations) {
  const voice = await record("दीदी मेज़ पर दो कप रखती हैं।", style);
  const plan = arrange([{at:0,room:1,long:voice.length/rate}],1+dialogue.length/rate,true);
  const spoken = stretch(voice,plan.placed[0].speed,rate);
  const start = Math.round((1+plan.seconds-(1+dialogue.length/rate))*rate);
  if (!spoken.length || spoken.length > start || !dialogue.length) throw Error("Invalid mix");
  const mix = new Int16Array(start+dialogue.length);
  for (const [offset,clip] of [[0,spoken],[start,dialogue]] as const)
    mix.set(Int16Array.from(clip,x=>Math.max(-32768,Math.min(32767,x*32768))),offset);
  const pcm = Buffer.from(mix.buffer);
  const heard = await hearWords(pcm,rate,meter,"hi-IN");
  timings[style] = +(start/rate-1).toFixed(2);
  console.log(style, timings[style], heard.words);
  writeFileSync(dir+"/"+style+".wav",wav(pcm));
}
writeFileSync(dir+"/holds.json",JSON.stringify(timings)+"\n");
