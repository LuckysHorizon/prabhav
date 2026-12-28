import takes from "../evals/captions.json";
import { frame, lay, score, type Take } from "../lib/bench.ts";
import { languages } from "../lib/types.ts";
import { Heard } from "./heard.tsx";
import "./bench.css";

const all = takes as Take[], result = score(all), one = (n: number) => n.toFixed(1);
/** Worked out when the page is built, from the same recordings the tests use, so the page can't claim more than the code does. */
const heard = result.each.map((s, n) => {
  const take = all[n];
  let at = 0;
  return {
    code: s.language, name: languages[s.language].name, own: s.language === "en-IN" ? "English" : languages[s.language].own, html: languages[s.language].html, right: s.words - s.off, words: s.words, seconds: take.seconds,
    rows: lay(take).map((c) => ({ from: c.start, to: c.start + c.length, words: c.words.map((w) => ({ text: w.text, wrong: s.wrong.has(at++) })) })),
  };
});

const reach = 60, near = result.starts.filter((n) => Math.abs(n) <= reach), stack = new Map<number, number>();
const dots = near.map((n) => { const column = Math.round(n / 2) * 2, high = stack.get(column) ?? 0; stack.set(column, high + 1); return { column, high }; });

const jobs = [
  { tool: "Saaras", job: "Hears the video and times every word", result: `${one(result.right)}% of words right, in our test`, use: "Captions, cutting long pauses, finding the best moments of a talk" },
  { tool: "Token Factory", job: "Turns a request into edits", result: "Five changes in about 3 seconds", use: "“Cut the pauses and add Telugu captions”, in any language" },
  { tool: "Sarvam’s latest TTS model", job: "Speaks, and replaces a voice", result: "12 seconds of video in three languages in about 7 seconds", use: "Dubbing, narration for silent clips, your own voice in 11 languages" },
  { tool: "Sarvam Translate", job: "Writes captions in languages without a voice", result: "12 more languages, which makes 23 in all", use: "Viewers who read Assamese, Nepali, Santali or Urdu" },
  { tool: "Sarvam Dictate", job: "Turns loose talk into a clean script", result: "The “um”s are left out, and what you meant stays", use: "Speaking a script or a request when typing is slow or hard" },
];

export function Bench() {
  return (
    <section className="bench" id="tested" aria-labelledby="bench-title">
      <div className="intro">
        <h2 id="bench-title">Captions that land with the voice</h2>
        <p>We wrote a script in 11 languages, had it spoken, and checked every caption against it. {result.inFrame} of {result.starts.length} starts were less than one film frame from the sound.</p>
      </div>

      <figure className="bench-time">
        <svg viewBox="-212 0 424 212" role="img" aria-label={`Each dot is a word that follows a pause. ${result.inFrame} of ${result.starts.length} start within one film frame of the sound, and half are within ${result.middle} milliseconds.`}>
          <rect x={-frame * 5} y="0" width={frame * 10} height="178" rx="12" />
          <line x1="0" x2="0" y1="0" y2="178" />
          {dots.map((d, i) => <circle key={i} cx={d.column * 5} cy={167 - d.high * 11} r="4.6" />)}
          <text x="0" y="203">The sound begins</text>
          <text x={-frame * 5} y="203" data-side="start">One frame early</text>
          <text x={frame * 5} y="203" data-side="end">One frame late</text>
        </svg>
        <figcaption>{result.starts.length - near.length} more are too far away to show here: {result.starts.filter((n) => Math.abs(n) > reach).map((n) => `${(Math.abs(n) / 1000).toFixed(1)} seconds ${n < 0 ? "early" : "late"}`).join(" and ")}.</figcaption>
      </figure>

      <Heard list={heard} right={one(result.right)} words={result.words} />

      <div className="bench-jobs">
        <h3>What each Sarvam tool does in the editor</h3>
        <table>
          <thead><tr><th scope="col">Tool</th><th scope="col">Its job</th><th scope="col">Result</th><th scope="col">Good for</th></tr></thead>
          <tbody>{jobs.map((j) => <tr key={j.tool}><th scope="row">{j.tool}</th><td data-label="Its job">{j.job}</td><td data-label="Result">{j.result}</td><td data-label="Good for">{j.use}</td></tr>)}</tbody>
        </table>
        <p>
          The caption test uses {result.seconds} seconds of speech from stock voices, with no background noise. Real footage is harder, so expect more mistakes there. Some differences are only a missing space.{" "}
          <a href="https://github.com/LuckysHorizon/prabhav/blob/main/evals/captions.ts">Run the test yourself</a>. For wider tests by Sarvam, read <a href="https://www.sarvam.ai/blogs/saaras-v4">the Saaras V4 benchmarks</a>.
        </p>
      </div>
    </section>
  );
}
