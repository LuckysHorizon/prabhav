"use client";

import Link from "next/link";
import { useRef, useState } from "react";

const versions = [
  { file: "talk", html: "hi", own: "हिन्दी", name: "Hindi, the original" },
  { file: "talk-te", html: "te", own: "తెలుగు", name: "Telugu" },
  { file: "talk-bn", html: "bn", own: "বাংলা", name: "Bengali" },
  { file: "talk-ml", html: "ml", own: "മലയാളം", name: "Malayalam" },
];

/** One video with four voices. Changing the language carries on from the same moment. */
export function Revoiced({ open }: { open: boolean }) {
  const [on, setOn] = useState(versions[0]);
  const video = useRef<HTMLVideoElement>(null);

  function hear(next: typeof on) {
    const player = video.current!;
    const at = player.ended || on === next ? 0 : player.currentTime;
    setOn(next);
    player.src = `/samples/${next.file}.mp4`;
    player.currentTime = at;
    player.play().catch(() => {});
  }

  return (
    <section className="recast" id="revoice" aria-labelledby="recast-title">
      <div className="intro">
        <h2 id="recast-title">Same video, another language</h2>
        <p>
          Prabhav listens to your video, carries every line across, and says it at the same moment the first voice did.
          It understands 23 Indian languages and speaks 11.
        </p>
        <div className="hear-in" role="group" aria-label="Hear this video in">
          {versions.map((v) => (
            <button key={v.file} type="button" lang={v.html} aria-pressed={on.file === v.file} aria-label={`${v.own}, ${v.name}`} onClick={() => hear(v)}>{v.own}</button>
          ))}
        </div>
        <p>Your video never leaves your device. Only its sound and words go to Sarvam. All four voices here are AI.</p>
        {open && <Link className="button" href="/revoice">Re-voice a video</Link>}
      </div>
      <video ref={video} controls playsInline preload="none" poster="/samples/talk.jpg" src="/samples/talk.mp4" aria-label={`A made-up tea stall, narrated in ${on.name}`} />
    </section>
  );
}
