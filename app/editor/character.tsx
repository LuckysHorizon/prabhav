import { useState } from "react";
import { casting, pronounce, type Character, type Casting } from "../../lib/character.ts";
import { linesOf, newId, type Project, type Sound } from "../../lib/editor.ts";
import { languages } from "../../lib/types.ts";
import { voices } from "../../lib/voices.ts";

export type Assignment = { person: Character; ids: string[]; preview: boolean };

export function CharacterPanel({ project, line, apply }: { project: Project; line: Sound; apply: (job: Assignment) => void }) {
  const people = project.characters ?? [];
  const [id, pick] = useState(line.character ?? "");
  if (!line.by?.voice || line.by.own) return null;
  const person = people.find(c => c.id === id);
  const { language, voice, speaker } = line.by;
  return <details className="ed-character">
    <summary>{person?.name ?? "Character & pronunciation"}, {languages[language].name}</summary>
    <label>Character<select value={id} onChange={e => pick(e.target.value)}>
      <option value="">New character</option>
      {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
    <Settings key={id} project={project} line={line} person={person} initial={casting(person, language, {voice,speaker})} apply={apply}/>
  </details>;
}

function Settings({ project, line, person, initial, apply }: { project: Project; line: Sound; person?: Character; initial: Casting; apply: (job: Assignment) => void }) {
  const language = line.by!.language, list = voices[language];
  const [name, rename] = useState(person?.name ?? ""), [cast, set] = useState(initial);
  const candidates = linesOf(project).filter(s => s.by?.language === language && !s.by.own && s.by.voice && (s.id === line.id || !s.character || s.character === person?.id));
  const [ids, select] = useState([line.id]);
  const selected = candidates.filter(s => ids.includes(s.id));
  const update = (change: Partial<Casting>) => set({ ...cast, ...change });
  let problem = "";
  const rows = selected.map(s => {
    try { return pronounce(s.said!, cast.rules); }
    catch (error) { problem = (error as Error).message; return ""; }
  });
  const duplicate = project.characters?.some(c => c.id !== person?.id && c.name.toLowerCase() === name.trim().toLowerCase());
  function submit(preview: boolean) {
    const next = { id: person?.id ?? newId("character"), name: name.trim(), cast: { ...person?.cast, [language]: cast } };
    apply({ person: next, ids: preview ? [line.id] : ids, preview });
  }
  return <>
    <label>Name<input type="text" maxLength={36} placeholder="e.g. Meera" value={name} onChange={e => rename(e.target.value)}/></label>
    <label>Voice for {languages[language].name}<select value={cast.voice} onChange={e => update({ voice: e.target.value, speaker: list.man.some(v => v.id === e.target.value) ? "man" : "woman" })}>
      {[...list.woman,...list.man].map(v => <option key={v.id} value={v.id}>{v.name}, {v.home}</option>)}
    </select></label>
    <label>Pace<select value={cast.pace} onChange={e => update({pace: e.target.value as Casting["pace"]})}>
      <option value="held">Slower</option><option value="open">Natural</option><option value="rush">Faster</option>
    </select></label>
    <label>Region note, for your reference<input type="text" maxLength={60} value={cast.region} placeholder="e.g. Hyderabad" onChange={e => update({region:e.target.value})}/></label>
    <h3>Pronunciation</h3>
    <p className="aside">Use one word per box. Only the voice changes. Captions keep the original spelling.</p>
    {cast.rules.map((rule,i) => <div className="ed-rule" key={i}>
      {(["written","spoken"] as const).map(k => <label key={k}>{k === "written" ? "Written" : "Say as"}<input type="text" maxLength={64} value={rule[k]} onChange={e => update({rules:cast.rules.map((r,j) => i === j ? {...r,[k]:e.target.value} : r)})}/></label>)}
      <button type="button" className="tool" aria-label={"Remove pronunciation " + (i+1)} onClick={() => update({rules:cast.rules.filter((_,j)=>j!==i)})}>×</button>
    </div>)}
    <button className="tool" type="button" disabled={cast.rules.length >= 12} onClick={() => update({rules:[...cast.rules,{written:"",spoken:""}]})}>+ Add pronunciation</button>
    <h3>Lines to record: {selected.length}</h3>
    <div className="ed-casting">{candidates.map(s => <label key={s.id}>
      <input type="checkbox" checked={ids.includes(s.id)} disabled={s.id === line.id} onChange={e => select(e.target.checked ? [...ids,s.id] : ids.filter(id => id !== s.id))}/>
      <span lang={languages[language].html}>{s.said}{ids.includes(s.id) && !problem && rows[selected.indexOf(s)] !== s.said && <strong> said as {rows[selected.indexOf(s)]}</strong>}</span>
    </label>)}</div>
    <p role="status" className="aside">{problem || (duplicate ? "Choose a different character name." : "Preview uses one line. Recording saves the profile and selected takes in one undoable edit.")}</p>
    <button type="button" className="tool" disabled={!!problem} onClick={() => submit(true)}>Preview this line</button>
    <button type="button" className="button" disabled={!!problem || duplicate || !name.trim()} onClick={() => submit(false)}>Record {ids.length} {ids.length === 1 ? "line" : "lines"}</button>
  </>;
}
