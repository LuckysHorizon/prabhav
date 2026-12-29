import type { Metadata } from "next";
import Link from "next/link";
import { HelpButton, ToolsButton, Ways } from "../ways";
import { ready } from "../../lib/store.ts";
import holds from "../../public/narration/holds.json";
import { narrations } from "../../lib/revoice.ts";
import "./demo.css";
import { Stage } from "./stage";
import { Film } from "../film/player.tsx";

const site = "https://prabhav-studio.vercel.app";
const title = "Watch Prabhav at work";
const description = "One tea stall clip becomes a finished video, speaks Telugu and Tamil, and is described for people who can’t see it. Every tool in Prabhav, working, in 3 minutes 20 seconds.";
const picture = { url: "/launch/full-demo-card.jpg", width: 1200, height: 630, alt: "The Prabhav editor with a tea stall video in Telugu, under the words Film once. Be heard in 11 languages." };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: `${title} | Prabhav`,
  description,
  alternates: { canonical: "/demo" },
  openGraph: {
    title, description, type: "video.other", url: "/demo", images: [picture],
    videos: [{ url: `${site}/launch/full-demo.mp4`, type: "video/mp4", width: 1920, height: 1080 }],
  },
  twitter: { card: "summary_large_image", title, description, images: [picture] },
};

export default function Page() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar"><Link className="name" href="/" aria-label="Prabhav, home page">Prabhav</Link><div className="ways-end"><ToolsButton here="home" /><HelpButton /></div></header>
      <Ways here="home" />
      <Stage>
        <h1>{title}</h1>
        <Film show="demo" />
        <div className="under">
          <p>Every screen is a real recording of the app. Waits are shortened, except the first video, which is timed on screen. The voices are AI voices made with Sarvam&rsquo;s latest TTS model, and the AI partner in the rehearsal speaks through Sarvam&rsquo;s Voice Agents.</p>
          <p className="start">
            {ready() && <Link className="button" href="/editor">Edit a video</Link>}
            <Link className="button light" href="/">See what it does</Link>
          </p>
        </div>
        <section id="narration" aria-labelledby="compare">
          <p>Recorded in Hindi with Sarvam&rsquo;s latest TTS model</p>
          <h2 id="compare">One scene, three readings</h2>
          <p>Listen for the change in pace. Each narrator has one second before the next speaker. The picture waits just long enough to keep both voices clear.</p>
          <div className="readings">
            {narrations.map(style => <article key={style}>
              <h3>{style}</h3>
              <audio controls preload="none" aria-label={style + " Hindi narration and dialogue"} src={`/narration/${style}.wav`} />
              <p>Picture waits {holds[style].toFixed(2)} s</p>
            </article>)}
          </div>
          <p lang="hi">दीदी मेज़ पर दो कप रखती हैं। “आपकी चाय तैयार है।”</p>
          <p>She sets two cups on the table. “Your tea is ready.”</p>
          <div className="start"><Link className="button" href="/describe">Describe a video</Link>
            <Link className="button light" href="/lab">Compare whispers</Link></div>
        </section>
      </Stage>
    </>
  );
}
