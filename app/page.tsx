import Link from "next/link";
import { ready } from "../lib/store.ts";
import { Push, Stage } from "./stage";

// The studio needs its keys. Without them, the page says it is still being built.
const open = ready();
const repo = "https://github.com/LuckysHorizon/prabhav";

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

const tools = [
  ["Saaras", "hears your scene, even when you mix languages"],
  ["Sarvam 105B", "asks what your scene leaves out"],
  ["Document AI", "reads a script page from a photo or PDF"],
  ["Token Factory", "runs the open model that looks at your clips, and writes and directs the lines"],
  ["Sarvam Prism", "ranks the drafts so you only hear the best"],
  ["Bulbul", "performs the takes"],
];

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="bar">
        <a className="name" href="#main" aria-label="Prabhav, top of page">
          Prabhav
        </a>
        <nav aria-label="Page">
          <a href="#talk">How it works</a>
          <a href="#shorts">Shorts</a>
          <a href={repo}>GitHub</a>
        </nav>
      </header>

      <main id="main" tabIndex={-1}>
        <Stage>
          <div className="offer">
            <h1 id="title">Describe the moment. Hear the dialogue.</h1>
            <p>
              Prabhav is a dialogue studio for Indian film writers. Tell it your
              scene in your own language, and it performs original lines back to
              you.{open ? "" : " We’re building it this week."}
            </p>
            {open && <Link className="button" href="/studio">Open the studio</Link>}
          </div>
        </Stage>

        <section className="talk" id="talk" aria-labelledby="talk-title">
          <div className="intro">
            <h2 id="talk-title">It asks before it writes</h2>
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

        <section className="takes" aria-labelledby="takes-title">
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

        <section className="pushing" aria-labelledby="push-title">
          <div className="intro">
            <h2 id="push-title">Close, but not there yet? Push it.</h2>
            <p>
              Ask for more and the line itself changes, along with the voice.
              Move the slider to see one threat grow.
            </p>
          </div>
          <Push />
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

        <section className="short" id="shorts" aria-labelledby="short-title">
          <video controls playsInline preload="none" poster="/samples/short.jpg" src="/samples/short.mp4" aria-label="A Short about a tea stall, made by Prabhav. Captions are part of the picture." />
          <div className="intro">
            <h2 id="short-title">Already filmed it? Drop in the clips.</h2>
            <p>
              Pick a template, or copy the timing of a Short you like. Prabhav looks at your clips, chooses the shots,
              writes the words, performs them and cuts the picture to the voice.
            </p>
            <p>
              Prabhav wrote, voiced and cut this one from four animated clips and three sentences about a made-up tea stall.
            </p>
            {open && <Link className="button" href="/shorts">Make a Short</Link>}
          </div>
        </section>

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
            <h2 id="build-title">Being built this week, in the open</h2>
            <p>
              Prabhav is an entry in Sarvam&rsquo;s Year-End Hackathon, 25 to 29
              December 2026. {open ? "You can already speak, type or scan a scene, answer a question or two, hear three takes, even in your actor’s own voice, push them or change their language, and turn the best one into a pitch video. Or give it clips and a template, and get a finished Short." : "The studio isn’t open yet."}{" "}
              The sample lines on this page were written by hand.
            </p>
            <a className="button" href={repo}>
              Follow the build on GitHub
            </a>
          </div>
          <div>
            <h3>The Sarvam products behind it</h3>
            <ul>
              {tools.map(([name, job]) => (
                <li key={name}>
                  <strong>{name}</strong> {job}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer>
        <p>
          Prabhav means &ldquo;impact&rdquo; in Hindi. In Telugu, it&rsquo;s{" "}
          <span lang="te">ప్రభావం</span>. Made by{" "}
          <a href="https://github.com/LuckysHorizon">LuckysHorizon</a>. An
          independent project, not a Sarvam product.
        </p>
      </footer>
    </>
  );
}
