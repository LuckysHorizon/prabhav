import "./cut.css";

/** Where each clip ends up, and how much silence came before it, in percent of the timeline. */
const clips = [
  { frame: "street", word: "మీ", at: 0, wide: 13, before: 0 },
  { frame: "kettle", word: "మాట", at: 13, wide: 15, before: 10 },
  { frame: "glasses", word: "అందరికీ", at: 28, wide: 21, before: 19 },
  { frame: "night", word: "చేరాలి", at: 49, wide: 18, before: 33 },
];
const loud = [6, 13, 9, 17, 11, 19, 8, 15, 20, 10, 16, 7, 18, 12, 9, 17, 6, 14];

/** The agent doing what it was asked. This is the finished edit; app/motion.tsx rewinds it and lets the scroll play it. */
export function Cut() {
  return (
    <figure className="cut">
      <div className="cut-inside">
        <div className="cut-picture" aria-hidden="true">
          {clips.map((c) => <div key={c.frame}><img src={`/samples/frame-${c.frame}.jpg`} width={540} height={960} loading="lazy" alt="" /><b lang="te">{c.word}</b></div>)}
        </div>
        <div className="cut-work">
          <figcaption><span>Cut the pauses,</span> <span>voice it in Telugu,</span> <span>and make it punchy</span></figcaption>
          <div className="cut-time" aria-hidden="true">
            <div className="cut-row" data-kind="caption">{clips.map((c) => <span key={c.frame} lang="te" style={{ left: `${c.at}%`, width: `${c.wide}%` }}>{c.word}</span>)}</div>
            <div className="cut-row" data-kind="video">
              {clips.slice(1).map((c, i) => <i key={c.frame} style={{ left: `${c.at + clips[i].before}%`, width: `${c.before - clips[i].before}%` }} />)}
              {clips.map((c) => <span key={c.frame} data-before={c.before} style={{ left: `${c.at}%`, width: `${c.wide}%`, backgroundImage: `url(/samples/frame-${c.frame}.jpg)` }} />)}
            </div>
            <div className="cut-row" data-kind="voice">{clips.map((c, n) => <span key={c.frame} style={{ left: `${c.at}%`, width: `${c.wide}%` }}><svg viewBox="0 0 72 24" preserveAspectRatio="none"><path d={loud.map((_, i) => { const h = loud[(i * 5 + n * 7) % loud.length] / 2; return `M${i * 4 + 2} ${12 - h}V${12 + h}`; }).join("")} /></svg></span>)}</div>
            <div className="cut-head"><i /></div>
          </div>
        </div>
      </div>
    </figure>
  );
}
