import { test } from "node:test";
import assert from "node:assert/strict";
import { casting, pronounce, type Character } from "../lib/character.ts";
import { empty, evenly, putTake, takesOf, type Project, type Sound } from "../lib/editor.ts";
import { voices } from "../lib/voices.ts";

const rules = [{written:"Prabhav",spoken:"ప్రభావ్"}];
const actor = {speaker:"woman",voice:"simran_hi_latenight"} as const;
test("whole names change once, preserving punctuation, numbers and other names", () => {
  assert.equal(pronounce("Prabhav! PRABHAV, Prabhav2 ₹450",rules),"ప్రభావ్! ప్రభావ్, Prabhav2 ₹450");
  assert.equal(pronounce("ప్రభావ్ ప్రభావ్‌తో",[{written:"ప్రభావ్",spoken:"Prabhav"}]),"Prabhav ప్రభావ్‌తో");
  for (const spoken of ["two words","[CRY]","123",""]) assert.throws(()=>pronounce("Prabhav",[{written:"Prabhav",spoken}]));
  assert.throws(()=>pronounce("Prabhav", [...rules,...rules]));
});

test("same stock actor follows a character, while language-specific notes and rules stay local", () => {
  const person: Character = {id:"host",name:"Meera",cast:{"te-IN":{...actor,pace:"held",rules,region:"Hyderabad"}}};
  for (const language of ["hi-IN","ta-IN","en-IN"] as const) {
    const next = casting(person,language,{speaker:"man",voice:voices[language].man[0].id});
    assert.equal(next.voice,actor.voice);
    assert.equal(next.pace,"held");
    assert.deepEqual(next.rules,[]);
    assert.equal(next.region,"");
  }
});

test("three recast lines survive project serialization, keep spelling and leave a second character untouched", () => {
  const sounds: Sound[] = [0,1,2,3].map(i=>({id:String(i),media:"old"+i,role:"voice",volume:1,ai:true,start:i*3,from:0,to:2,speed:1,before:0,after:0,said:"Prabhav",by:{...actor,language:"te-IN"},character:i===3?"guest":undefined}));
  const original: Project = {...empty(),sounds};
  let next = original;
  for (const s of sounds.slice(0,3)) next = putTake(next,s.id,{media:"new"+s.id,from:0,to:2,speed:1,character:"host",by:{...s.by!,voice:"pooja_te_conversation"},said:s.said,words:evenly(s.said!,2)});
  const restored: Project = JSON.parse(JSON.stringify(next));
  assert.deepEqual(restored.sounds.map(s=>s.character),["host","host","host","guest"]);
  assert.equal(restored.sounds[0].words![0].text,"Prabhav");
  assert.equal(next.sounds[3],original.sounds[3]);
  const previous = putTake(restored,"0",takesOf(restored.sounds[0])[0]);
  assert.equal(previous.sounds[0].by?.voice,actor.voice);
  assert.equal(previous.sounds[0].character,undefined);
  assert.equal(original.sounds[0].media,"old0");
});
