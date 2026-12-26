"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** A tick that draws itself. Adapted from Task Check by beUI (MIT). */
export const Tick = () => <svg className="ed-tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M6.5 12.5l3.8 3.8L17.5 8.6" pathLength={1} /></svg>;

/** True for a moment after `mark` is called. */
export function useSaved(): [boolean, () => void] {
  const [saved, setSaved] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [saved, () => { setSaved(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSaved(false), 2600); }];
}
/** What a download button says before and after it's pressed, without changing size. The idea is Download Button by beUI (MIT). */
export const SaveFace = ({ saved, children }: { saved: boolean; children: ReactNode }) => (
  <span className="ed-save" data-saved={saved || undefined}><span>{children}</span><span aria-hidden="true">{saved && <Tick />}Download started</span><span className="hidden" role="status">{saved ? "Download started" : ""}</span></span>
);
export function SaveLink({ href, file, className, children }: { href: string; file: string; className: string; children: ReactNode }) {
  const [saved, mark] = useSaved();
  return <a className={className} href={href} download={file} onClick={mark}><SaveFace saved={saved}>{children}</SaveFace></a>;
}
