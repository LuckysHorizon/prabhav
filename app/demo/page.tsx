import type { Metadata } from "next";
import Link from "next/link";
import { HelpButton, ToolsButton, Ways } from "../ways";
import { ready } from "../../lib/store.ts";
import { Film } from "../film/player.tsx";

const site = "https://prabhav-studio.vercel.app";
const title = "Watch Prabhav at work";
const description = "Every studio in 45 seconds. Ask the editor for a change, give a Hindi video two Telugu voices, turn a long talk into Shorts, then scan, speak and rehearse a scene.";
const picture = { url: "/launch/tour-card.jpg", width: 1200, height: 630, alt: "The Prabhav logo above its editor, Re-voice and Dialogue studios" };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: `${title} | Prabhav`,
  description,
  alternates: { canonical: "/demo" },
  openGraph: {
    title, description, type: "video.other", url: "/demo", images: [picture],
    videos: [{ url: `${site}/launch/tour.mp4`, type: "video/mp4", width: 1920, height: 1080 }],
  },
  twitter: { card: "summary_large_image", title, description, images: [picture] },
};

export default function Page() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar"><Link className="name" href="/" aria-label="Prabhav, home page">Prabhav</Link><div className="ways-end"><ToolsButton here="home" /><HelpButton /></div></header>
      <Ways here="home" />
      <main id="main" tabIndex={-1} className="cinema">
        <h1>{title}</h1>
        <Film show="demo" />
        <div className="under">
          <p>Every screen is a real recording of the app, with the waiting cut out. Every voice is an AI voice, made with Sarvam&rsquo;s latest TTS model.</p>
          <p className="start">
            {ready() && <Link className="button" href="/editor">Edit a video</Link>}
            <Link className="button light" href="/">See what it does</Link>
          </p>
        </div>
      </main>
    </>
  );
}
