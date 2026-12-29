"use client";

import { useEffect, useRef, useState } from "react";

/** The launch film and the demo. A large play button first, then the browser's own controls. Nothing but the poster loads until someone presses play. */
const films = {
  film: { src: "/launch/prabhav.mp4", poster: "/launch/poster.webp", captions: "/launch/captions.vtt", name: "Prabhav launch film, 20 seconds", play: "Play the film, 20 seconds with sound" },
  demo: { src: "/launch/full-demo.mp4", poster: "/launch/full-demo.webp", captions: "/launch/full-demo.vtt", name: "Prabhav demo, 3 minutes 20 seconds", play: "Play the demo, 3 minutes 20 seconds with sound" },
};

export function Film({ show = "film" }: { show?: keyof typeof films }) {
  const { src, poster, captions, name, play: label } = films[show];
  const video = useRef<HTMLVideoElement>(null);
  const [begun, setBegun] = useState(false);
  // The play button is gone now, so the keyboard carries on from the player.
  useEffect(() => { if (begun) video.current?.focus(); }, [begun]);
  const play = () => {
    setBegun(true);
    video.current?.play().catch(() => {});
  };
  return (
    <div className="screen">
      <video ref={video} controls={begun} playsInline preload="none" poster={poster} width={1920} height={1080} aria-label={name} onPlay={() => setBegun(true)}>
        <source src={src} type="video/mp4" />
        <track kind="captions" src={captions} srcLang="en" label="English" />
      </video>
      {!begun && (
        <button type="button" onClick={play} aria-label={label}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" /></svg>
        </button>
      )}
    </div>
  );
}
