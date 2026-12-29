import Link from "next/link";
import { heroBeats, heroLanguages, heroLines, heroPace } from "../lib/hero.ts";
import { sign } from "../lib/sign.ts";
import { ready } from "../lib/store.ts";
import { Bar } from "./bar.tsx";
import { Bench } from "./bench.tsx";
import { Compare } from "./compare.tsx";
import { Connect } from "./connect.tsx";
import { Costs } from "./costs.tsx";
import { Alphabets } from "./alphabets.tsx";
import { Cut } from "./cut.tsx";
import { Features } from "./features.tsx";
import { Film } from "./film/player.tsx";
import { Motion } from "./motion.tsx";
import { OwnVoice } from "./own";
import { Revoiced } from "./revoiced.tsx";
import { Pipeline } from "./pipeline.tsx";
import { groups } from "./places.ts";
import localFont from "next/font/local";
import { Stage } from "./stage";
import { Toolbox } from "./toolbox.tsx";
import { more, tools } from "./tools.ts";
import "./studio/studio.css";

// The studio needs its keys. Without them, the page says it is still being built.
const open = ready();

/** The cold line in each language, signed so our voice route will perform it in a lent voice. */
const yours = open ? heroLanguages.map((language) => {
  const { rows, en } = heroLines[language].cold;
  return sign({
    id: `hero-${language}`, language, speaker: "man", technique: "reversal", text: rows.join(" "), meaning: en, note: "",
    delivery: heroPace("cold"), beats: heroBeats(language, "cold"),
  });
}) : [];

const talk = [
  {
    who: "Writer",
    te: "ఒక action scene. Hero ఒక్కడే, villains ఇరవై మంది. Punchy dialogue కావాలి.",
    en: "An action scene. One hero, twenty villains. I need a punchy dialogue.",
  },
  {
    who: "Prabhav",
    te: "ఈ line కి ముందు ఏం జరిగింది?",
    en: "What happened just before this line?",
  },
  {
    who: "Writer",
    te: "Villain తమ్ముడిని hero ఇప్పుడే కొట్టాడు.",
    en: "The hero has just beaten the villain’s brother.",
  },
  {
    who: "Prabhav",
    te: "విన్నాక audience కి ఏం అనిపించాలి?",
    en: "What should the audience feel when they hear it?",
  },
  { who: "Writer", te: "Goosebumps రావాలి.", en: "Goosebumps." },
];

/** A pen-written Telugu italic, for the line that gets the whistles. */
const gurajada = localFont({ src: "./fonts/gurajada-italic.woff2", style: "italic", weight: "400", variable: "--font-gurajada", preload: false });

const takes = [
  {
    style: "A quiet threat",
    tone: "quiet",
    te: "నువ్వు మందితో వచ్చావ్... నేను నీ టైమ్‌తో వచ్చా.",
    en: "You came with men. I came with your time.",
  },
  {
    style: "A twist of words",
    tone: "level",
    te: "భయపడటం నాకు రాదు... భయపెట్టడం నీకు చేతకాదు!",
    en: "I don’t know how to fear. You don’t know how to cause it.",
  },
  {
    style: "One for the whistles",
    tone: "loud",
    te: "నీ వెనక ఎంతమంది ఉన్నారో లెక్కపెట్టుకో... పడిపోయాక లెక్క నేను చెప్తా!",
    en: "Count the men behind you. Once they fall, I’ll give you the count.",
  },
];

const languages = [
  {
    name: "Telugu",
    lang: "te",
    parts: [["భయపడటం", " నాకు రాదు... "], ["భయపెట్టడం", " నీకు చేతకాదు!"]],
    echo: "bhayapadatam, bhayapettadam",
  },
  {
    name: "Hindi",
    lang: "hi",
    parts: [["डरना", " मुझे आता नहीं... "], ["डराना", " तुझे आता नहीं!"]],
    echo: "darna, daraana",
  },
  {
    name: "Tamil",
    lang: "ta",
    parts: [["பயப்பட", " எனக்குத் தெரியாது... "], ["பயமுறுத்த", " உனக்குத் தெரியாது!"]],
    echo: "bayappada, bayamurutha",
  },
];

const access = [
  ["Can’t or would rather not speak", "Type the scene and tap your answers. You get the same takes."],
  ["Can’t hear the takes", "Every line comes with its text, its meaning and a note on the delivery."],
  ["Can’t see the screen", "The studio is built for a keyboard and a screen reader, and every line can be heard."],
];

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar open={open} />

      <main id="main" tabIndex={-1}>
        <Stage>
          <p className="brand">
            <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#FFFFFF" /><g fill="#FF7A1A"><rect x="7" y="13" width="2" height="6" rx="1" /><rect x="12" y="10" width="4" height="12" rx="2" /><rect x="19" y="6" width="6" height="20" rx="3" /></g></svg>
            Prabhav
          </p>
          <div className="offer">
            <h1 id="title">The creator studio that speaks your language</h1>
            <p>
              Add what you filmed and get a video that’s ready to post. Then edit it, dub it or write its dialogue, in 11
              languages.{open ? "" : " We’re building it this week."}
            </p>
            {open && (
              <nav className="choose" aria-labelledby="choose">
                <p id="choose">What do you want to make?</p>
                <div className="start first">
                  <Link className="button" href="/make">Make my video</Link>
                  <Link className="button light" href="/make#sample">Try our sample</Link>
                </div>
                <div className="start">
                  <Link className="button" href="/editor">Edit a video</Link>
                  <Link className="button light" href="/shorts">Make a Short</Link>
                  <Link className="button light" href="/revoice">Change language</Link>
                  <Link className="button light" href="/studio">Write a dialogue</Link>
                </div>
                <p className="also"><Link href="/lab">Voice Lab</Link> <button type="button" popoverTarget="tools">See every tool</button></p>
              </nav>
            )}
          </div>
        </Stage>

        <section className="film" id="film" aria-labelledby="film-title">
          <h2 id="film-title">Prabhav in 20 seconds</h2>
          <Film />
          <p><Link href="/demo">Watch the 45-second demo</Link> to see the real app at work, or <Link href="/film">open the film on its own page</Link> to share it.</p>
        </section>

        <Toolbox open={open} />

        <Features open={open} />

        <Connect />

        <section className="edits" id="editor" aria-labelledby="edits-title">
          <div className="intro">
            <h2 id="edits-title">Edit by asking</h2>
            <p>
              Say what you want in any language, and the agent makes the
              cuts, captions and voices on a real timeline. Change anything by hand, or undo all of it at once. Have any line whispered, shouted or slowed down. Lend your voice, and it speaks every language you pick.
            </p>
            {open && <Link className="button" href="/editor">Open the editor</Link>}
          </div>
          <Cut />
          <ul tabIndex={0} aria-label="Three looks for your video. Drag each one to compare it with the original">
            <li><Compare name="Poster look" before="/samples/before-poster.jpg" after="/samples/look-poster.jpg" alt="Poster look: the Hindi word for tea, giant, behind a man stirring a steaming pot" /><p><strong>Poster</strong> One giant word at a time, standing behind whoever is speaking.</p></li>
            <li><Compare name="Signal look" before="/samples/before-signal.jpg" after="/samples/look-signal.jpg" alt="Signal look: tea poured from a kettle into glasses, with thin lines and a Hindi caption that lights up the word being said" /><p><strong>Signal</strong> Thin lines, and words that light up as they&rsquo;re said.</p></li>
            <li><Compare name="Kolam look" before="/samples/before-kolam.jpg" after="/samples/look-kolam.jpg" alt="Kolam look: a cup of tea in a brass bowl, under a Telugu title inside a single line that loops around a grid of dots" /><p><strong>Kolam</strong> Dots and a single looping line, like the ones drawn at the door.</p></li>
          </ul>
        </section>

        <Bench />

        <Pipeline open={open} />

        <section className="short" id="shorts" aria-labelledby="short-title">
          <video controls playsInline preload="none" poster="/samples/short.jpg" src="/samples/short.mp4" aria-label="A Short about a tea stall, made by Prabhav. Captions are part of the picture." />
          <div className="intro">
            <h2 id="short-title">Already filmed it? Drop in the clips.</h2>
            <p>
              Pick a template, or copy the timing of a Short you like. Prabhav looks at your clips, chooses the shots,
              writes the words, performs them and cuts the picture to the voice.
            </p>
            <p>
              Prabhav wrote, voiced and cut this one from four ordinary clips and three sentences about a made-up tea stall. Nobody typed the captions.
            </p>
            <p>Have one long video? Sarvam finds its best moments, and each becomes its own Short. {open && <Link href="/shorts#long">Start with a long video</Link>}</p>
            {open && <Link className="button" href="/shorts">Make a Short</Link>}
          </div>
        </section>

        <Revoiced open={open} />

        <section className="voice" id="voice" aria-labelledby="voice-title">
          <div className="intro">
            <h2 id="voice-title">Ten seconds of you. Every line in your voice.</h2>
            <p>
              Read a short passage aloud and Prabhav copies your voice. It then performs your dialogues and every
              shot of your Shorts, in 11 languages, even the ones you don&rsquo;t speak.
            </p>
            <p>
              The passage says you agree, and has three words picked just then, so nobody can copy a voice from
              a film or an old recording. We don&rsquo;t keep it. Close the page and it&rsquo;s gone.
            </p>
          </div>
          {open ? <OwnVoice takes={yours} /> : <p className="meaning">You can try it here when the studio opens.</p>}
        </section>

        <section className="talk" id="talk" aria-labelledby="talk-title">
          <div className="intro">
            <h2 id="talk-title">Need a dialogue? It asks before it writes</h2>
            <p>
              Talk the way you would to a co-writer. Prabhav asks up to three short
              questions, only about what you left out. In a hurry? Skip them.
            </p>
          </div>
          <ol className="script">
            {talk.map((t) => (
              <li key={t.te} className={t.who === "Prabhav" ? "prabhav" : undefined}>
                <span className="who">{t.who}</span>
                <p className="said" lang="te">
                  {t.te}
                </p>
                <p className="meaning">{t.en}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={`takes ${gurajada.variable}`} aria-labelledby="takes-title">
          <h2 id="takes-title">Then you get three takes, each with its own attitude</h2>
          <ul>
            {takes.map((t) => (
              <li key={t.te} className={t.tone}>
                <h3>{t.style}</h3>
                <p className="spoken" lang="te">
                  {t.te}
                </p>
                <p className="meaning">{t.en}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="carry" aria-labelledby="carry-title">
          <div className="intro">
            <h2 id="carry-title">The punch travels, not just the meaning</h2>
            <p>
              This line works because two words echo each other. Prabhav rewrites it
              so the echo survives in the next language.
            </p>
          </div>
          <dl>
            {languages.map((l) => (
              <div key={l.lang}>
                <dt>{l.name}</dt>
                <dd>
                  <p className="spoken" lang={l.lang}>
                    {l.parts.map(([word, rest]) => (
                      <span key={word}>
                        <mark>{word}</mark>
                        {rest}
                      </span>
                    ))}
                  </p>
                  <p className="meaning">The echo: {l.echo}</p>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <Alphabets />

        <section className="access" aria-labelledby="access-title">
          <h2 id="access-title">You don&rsquo;t need a voice to direct one</h2>
          <dl>
            {access.map(([who, what]) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="build" aria-labelledby="build-title">
          <div className="intro">
            <h2 id="build-title">Open to everyone</h2>
            <p>
              {open ? "It’s free to try, with no account. You can speak, type or scan a scene, answer a question or two, hear three takes, even in your own voice or your actor’s, push them or change their language, and turn the best one into a pitch video. You can edit a video by asking, and speak it in other languages in your own voice. Or give it clips and a template, and get a finished Short. Or bring a video you already have, and give it a new voice in another language." : "The studio isn’t open yet."}{" "}
              Everyone shares one spending limit, so it can pause when that runs out. We made Prabhav for Sarvam&rsquo;s Year-End Hackathon in December 2026, and it&rsquo;s still growing.{" "}
              The sample lines on this page were written by hand. The ones at the top are performed by Sarvam&rsquo;s latest TTS model.
            </p>
          </div>
          <div>
            <h3>The Sarvam products behind it</h3>
            <ul>
              {[...tools, ...more].map(({ name, job }) => (
                <li key={name}>
                  <strong>{name}</strong> {job}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <Costs />
        <Motion />
      </main>

      <footer>
        <nav className="sitemap" aria-label="All pages">
          {groups.map((g) => <div key={g.name}><h2>{g.name}</h2><ul>{g.places.map((p) => <li key={p.id}><Link href={`/${p.id}`}>{p.name}</Link></li>)}</ul></div>)}
          <div><h2>For agents</h2><ul><li><Link href="/agents">Connect your agent</Link></li><li><Link href="/skills">Skills library</Link></li><li><a href="/llms.txt">llms.txt</a></li></ul></div>
          <div><h2>Prabhav</h2><ul><li><Link href="/demo">Watch the demo</Link></li><li><Link href="/lab">Voice Lab</Link></li><li><a href="https://github.com/LuckysHorizon/prabhav">GitHub</a></li><li><a href="https://github.com/LuckysHorizon/prabhav/blob/main/docs/GUIDE.md">Guide</a></li></ul></div>
        </nav>
        <p>
          Prabhav means &ldquo;impact&rdquo; in Hindi. In Telugu, it&rsquo;s{" "}
          <span lang="te">ప్రభావం</span>. Made by{" "}
          LuckysHorizon. Built for the Sarvam Hackathon.
        </p>
      </footer>
    </>
  );
}
