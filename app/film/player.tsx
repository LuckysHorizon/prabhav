"use client";

import { useEffect, useRef, useState } from "react";

/** The launch film. A large play button first, then the browser's own controls. Nothing but the poster loads until someone presses play. */
export function Film() {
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
      <video ref={video} controls={begun} playsInline preload="none" poster="/launch/poster.webp" width={1920} height={1080} aria-label="Prabhav launch film, 20 seconds" onPlay={() => setBegun(true)}>
        <source src="/launch/prabhav.mp4" type="video/mp4" />
        <track kind="captions" src="/launch/captions.vtt" srcLang="en" label="English" />
      </video>
      {!begun && (
        <button type="button" onClick={play} aria-label="Play the film, 20 seconds with sound">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" /></svg>
        </button>
      )}
    </div>
  );
}
