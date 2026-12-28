import { mkdirSync, writeFileSync } from "node:fs";
import { Meter } from "../lib/sarvam.ts";
import { speak, rewrite } from "../lib/recast.ts";
import { fit, stretch, type Said, type Spoken } from "../lib/revoice.ts";
import { dynamics, preserve, timingRisk } from "../lib/performance.ts";
import { voices } from "../lib/voices.ts";
import { rate, samples, wav } from "../lib/voice.ts";
import { hearWords } from "../lib/hear.ts";
import type { Language } from "../lib/types.ts";

const dir = "evals/results/dub";
const meter = new Meter();
const script: Spoken[] = [
  {text:"मीरा, आज तुम्हारी पहली कहानी छप गई!",emotion:"joyful"},
  {text:"सच में? मुझे यकीन नहीं हो रहा।",emotion:"unsure"},
  {text:"धीरे बोलो। माँ सो रही हैं।",emotion:"whisper"},
  {text:"सुबह उन्हें सबसे पहले बताऊँगी।",emotion:"warm"}
];
if (!process.env.SARVAM_TTS_MODEL?.trim() || process.env.SARVAM_TTS_MODEL === process.env.SARVAM_TTS_BACKUP_MODEL) throw Error("Beta required");
mkdirSync(dir,{recursive:true});
async function record(language: Language, lines: Spoken[]) {
  const clips = Array<{sound:Float32Array;hz:number}>(lines.length);
  for (const who of [0,1]) {
    const speaker = who ? "woman" : "man";
    const voice = voices[language][speaker].find(v=>v.name === (who ? "Simran" : "Mukul"))!;
    const result = await speak({language,speaker,voice:voice.id,lines:lines.filter((_,i)=>i%2===who)},meter);
    if(result.usedBackup) throw Error("Backup excluded");
    console.log(language,voice.name,"aligned",result.matched);
    const pcm = samples(result.audio);
    result.spans.forEach(({from,to},n)=>{
      const data = pcm.subarray(Math.round(from*rate)*2,Math.round(to*rate)*2);
      clips[2*n+who]={hz:rate,sound:Float32Array.from(new Int16Array(data.buffer,data.byteOffset,data.length/2),v=>v/32768)};
    });
  }
  return clips;
}
const source = await record("hi-IN",script);
let end=0;
const slots:Said[]=source.map((c,i)=>{
  const from=end+.45;
  end=from+c.sound.length/rate;
  return {from,to:end,text:script[i].text,who:i%2 as 0|1};
});
const seconds=end+.55;
const mix=(data:Float32Array[], starts:number[], duration:number)=>{
  const pcm=new Int16Array(Math.ceil(duration*rate));
  data.forEach((c,i)=>c.forEach((v,j)=>{pcm[Math.round(starts[i]*rate)+j]=Math.round(Math.max(-1,Math.min(1,v))*32767);}));
  return pcm;
};
const original=mix(source.map(c=>c.sound),slots.map(s=>s.from),seconds);
writeFileSync(dir+"/hi-IN.wav",wav(Buffer.from(original.buffer)));
const stats=dynamics(slots,seconds,original,rate);
console.log(stats);
for(const to of ["te-IN","ta-IN"] as const){
  const translated=await rewrite({from:"hi-IN",to,speaker:"man",second:"woman",lines:slots.map((s,i)=>({text:s.text,seconds:stats[i].duration,who:s.who}))},meter);
  const lines=preserve(slots,{said:slots,lines:script},translated);
  const clips=await record(to,lines);
  const {sounds,placed}=fit(slots,clips,seconds);
  const full=mix(sounds.map((s,i)=>stretch(s,placed[i].speed,rate)),placed.map(p=>p.from),Math.max(seconds,placed.at(-1)!.to+.3));
  writeFileSync(dir+"/"+to+".wav",wav(Buffer.from(full.buffer)));
  const heard=await hearWords(Buffer.from(full.buffer),rate,meter,to);
  console.log(to,heard.words.map(w=>w.text).join(" "));
  console.table(placed.map((p,i)=>({ ...lines[i],speed:p.speed.toFixed(2),...timingRisk(slots[i],slots[i+1]?.from??seconds,p)})));
}
console.log(meter.rupees);
