import type { Metadata } from "next";
import Link from "next/link";
import { ready } from "../../lib/store.ts";
import { Film } from "../film/player.tsx";

const site = "https://prabhav-studio.vercel.app";
const title = "Watch Prabhav at work";
const description = "Real runs of the app: one request gives a Telugu clip a Hindi voice, a title and captions. Then a line is whispered, and a film scene is performed.";
const picture = { url: "/launch/demo-card.jpg", width: 1200, height: 630, alt: "The Prabhav editor, with the agent's finished steps beside the video" };

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: `${title} | Prabhav`,
  description,
  alternates: { canonical: "/demo" },
  openGraph: {
    title, description, type: "video.other", url: "/demo", images: [picture],
    videos: [{ url: `${site}/launch/demo.mp4`, type: "video/mp4", width: 1920, height: 1080 }],
  },
  twitter: { card: "summary_large_image", title, description, images: [picture] },
};

export default function Page() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar"><Link className="name" href="/" aria-label="Prabhav, home page">Prabhav</Link></header>
      <main id="main" tabIndex={-1} className="cinema">
        <h1>{title}</h1>
        <Film show="demo" />
        <div className="under">
          <p>These are real runs of the app. Waiting is sped up only where the video says so. Every voice is an AI voice: Sarvam&rsquo;s latest TTS model.</p>
          <p className="start">
            {ready() && <Link className="button" href="/editor">Edit a video</Link>}
            <Link className="button light" href="/">See what it does</Link>
          </p>
        </div>
      </main>
    </>
  );
}
