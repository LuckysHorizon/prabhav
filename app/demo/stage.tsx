"use client";

import type { ReactNode } from "react";

export function Stage({ children }: { children: ReactNode }) {
  return <main id="main" tabIndex={-1} className="cinema" onPlayCapture={event => {
    for (const media of event.currentTarget.querySelectorAll<HTMLMediaElement>("video, audio")) {
      if (media !== event.target && !media.paused) media.pause();
    }
  }}>{children}</main>;
}
