import { test } from "node:test";
import assert from "node:assert/strict";
import { dynamics, preserve, timingRisk } from "../lib/performance.ts";
import { wordsInput, type Said } from "../lib/revoice.ts";

const slots: Said[] = [0,1,2,3].map((n) => ({ text:"Line "+n, from:n, to:n+.75, who:n%2 as 0|1 }));
test("energy compares only the same speaker and silence has no inferred level", () => {
  const pcm = new Int16Array(64000);
  [2000,500,1000,0].forEach((level,i)=>pcm.fill(level,i*16000,(i+1)*16000));
  const data=dynamics(slots,4,pcm);
  assert.deepEqual(data.map(s=>s.relative),[3,null,-3,null]);
  assert.ok(data.every(s=>s.pause===.25 && s.duration===.75));
  assert.ok(dynamics(slots,4).every(s=>s.relative===null));
});
test("only unchanged source beats carry their approved emotion across translations",()=>{
  const prior={said:slots,lines:slots.map(()=>({emotion:"whisper" as const}))};
  const next=slots.map(s=>({...s}));
  next[1].who=0;
  next[2].text="Edited";
  const translated=slots.map(()=>({emotion:"warm" as const,text:"వినండి"}));
  assert.deepEqual(preserve(next,prior,translated).map(l=>l.emotion),["whisper","warm","warm","whisper"]);
  assert.deepEqual(preserve(next,null,translated),translated);
});
test("early starts, rushed speech and missed deadlines each require review",()=>{
  const normal={from:1,to:1.8,late:0,speed:1};
  assert.equal(timingRisk(slots[1],2,normal).review,false);
  for(const change of [{from:.7},{to:2.16},{speed:1.09}]) assert.ok(timingRisk(slots[1],2,{...normal,...change}).review);
});
test("same-language shortening must be requested explicitly",()=>{
  const body={lines:[{text:"Hello",seconds:1}],speaker:"man",from:"en-IN",to:"en-IN"};
  assert.equal(wordsInput.parse(body).shorten,undefined);
  assert.equal(wordsInput.parse({...body,shorten:true}).shorten,true);
});
