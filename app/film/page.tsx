import type { Metadata } from "next";
import Link from "next/link";
import { HelpButton, ToolsButton, Ways } from "../ways";
import { ready } from "../../lib/store.ts";
import { Film } from "./player.tsx";

const site = "https://prabhav-studio.vercel.app";
const title = "Prabhav in 20 seconds";
const description = "Watch the launch film: edit videos by asking, turn clips into Shorts, and speak 11 languages, even in your own voice.";
const picture = { url: "/launch/card.jpg", width: 1280, height: 720, alt: "Prabhav, the creator studio that speaks your language" };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: `${title} | Prabhav`,
  description,
  alternates: { canonical: "/film" },
  openGraph: {
    title, description, type: "video.other", url: "/film", images: [picture],
    videos: [{ url: `${site}/launch/prabhav.mp4`, type: "video/mp4", width: 1920, height: 1080 }],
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
        <Film />
        <div className="under">
          <p>The editor scene is a real run, sped up. The voice is an AI voice: Sarvam&rsquo;s latest TTS model.</p>
          <p className="start">
            {ready() && <Link className="button" href="/editor">Edit a video</Link>}
            <Link className="button light" href="/">See what it does</Link>
          </p>
        </div>
      </main>
    </>
  );
}
