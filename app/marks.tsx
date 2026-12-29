import type { ReactNode } from "react";

const ink = "#1E2033", saffron = "#FF7A1A", indigo = "#3333CC", sky = "#C7D2FE", peach = "#FFE3CC", white = "#FFFFFF";

/** A logo for each tool: flat shapes in Prabhav's own colours, drawn to read at 32 pixels. [tile, drawing] on a 48 by 48 grid. */
const marks: Record<string, [string, ReactNode]> = {
  // A clip with a spark of work already done to it: play, and a tick.
  make: [saffron, <><rect x="8" y="10" width="26" height="28" rx="6" fill={white} /><path d="M17.500 18.600v10.800a.9.9 0 0 0 1.400.8l8.300-5.400a1 1 0 0 0 0-1.600l-8.300-5.400a.9.9 0 0 0-1.400.8Z" fill={ink} /><circle cx="34" cy="34" r="8.500" fill={indigo} /><path d="m30.300 34.200 2.700 2.700 4.800-5.300" fill="none" stroke={white} strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" /></>],
  // Clips on a timeline, and the playhead.
  editor: [ink, <><rect x="8" y="16" width="19" height="8" rx="3" fill={sky} /><rect x="17" y="28" width="23" height="8" rx="3" fill={white} /><path d="M24 8.5h6v4L27 15.5l-3-3Z" fill={saffron} stroke={saffron} strokeWidth="3" strokeLinejoin="round" /><path d="M27 14v26" stroke={saffron} strokeWidth="3.4" strokeLinecap="round" /></>],
  // One tall video in front of another.
  shorts: [saffron, <><rect x="21" y="9" width="17" height="28" rx="4.5" fill={ink} transform="rotate(12 29.5 23)" /><rect x="11" y="10" width="18" height="29" rx="4.5" fill={white} /><path d="M17 19.2v10.6a.9.9 0 0 0 1.4.8l7.6-5.3a1 1 0 0 0 0-1.6l-7.6-5.3a.9.9 0 0 0-1.4.8Z" fill={saffron} /></>],
  // One voice answers in another.
  revoice: [indigo, <><path d="M25 8h10a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-1v5l-6-5h-3a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6Z" fill={saffron} /><path d="M13 14h14a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-6l-7 6v-6h-1a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6Z" fill={white} /><path d="M14 22.5v3M20 19v10M26 21.5v5" stroke={indigo} strokeWidth="3.2" strokeLinecap="round" /></>],
  // A message that beats with a voice.
  message: [peach, <><path d="M14 10h20a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7H24l-9 7v-7h-1a7 7 0 0 1-7-7V17a7 7 0 0 1 7-7Z" fill={saffron} /><path d="M24 29.500c-5-3.400-7.500-6-7.500-9a3.900 3.900 0 0 1 7.500-1.600 3.900 3.900 0 0 1 7.500 1.600c0 3-2.500 5.600-7.500 9Z" fill={white} /></>],
  // Opening quotation marks.
  studio: [sky, <><path d="M21 12v5c-3 .6-4.6 2.6-4.8 6H18a3.5 3.5 0 0 1 3.5 3.500V32a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-6.500C8 17.5 12.5 12.5 21 12Z" fill={indigo} /><path d="M39.5 12v5c-3 .6-4.6 2.6-4.8 6h1.800a3.5 3.5 0 0 1 3.5 3.500V32a4 4 0 0 1-4 4h-5.500a4 4 0 0 1-4-4v-6.500c0-8 4.5-13 13-13.500Z" fill={saffron} /></>],
  // A theatre mask, half you and half your partner.
  rehearse: [peach, <><path d="M24 9c-5 0-9.5 1-14 2.800V23c0 9 6 15 14 17Z" fill={indigo} /><path d="M24 9c5 0 9.5 1 14 2.800V23c0 9-6 15-14 17Z" fill={saffron} /><path d="M15 20.500c1.2-1.6 3.8-1.6 5 0M28 20.500c1.2-1.6 3.8-1.6 5 0M17 28c3.5 5 10.5 5 14 0" fill="none" stroke={white} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>],
  // An eye that speaks.
  describe: [ink, <><path d="M5.5 24C10 15.5 16.5 11.5 24 11.500S38 15.5 42.5 24C38 32.5 31.5 36.5 24 36.500S10 32.5 5.5 24Z" fill={white} /><path d="M17.5 22.500v3M24 18v12M30.5 22.500v3" stroke={saffron} strokeWidth="4" strokeLinecap="round" /></>],
  // Someone with open arms.
  access: [indigo, <><circle cx="24" cy="12.5" r="4.5" fill={saffron} /><path d="M10.5 20.500c9 3 18 3 27 0M24 23v6M24 28l-6 11M24 28l6 11" fill="none" stroke={white} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></>],
  // The sun that fills Saathi's own page.
  saathi: ["#FFEBDB", <><path d="M4 48v-6a20 20 0 0 1 40 0v6Z" fill="#FFC08F" /><path d="M11 48v-5a13 13 0 0 1 26 0v5Z" fill={saffron} /><path d="M24 8v7M9 14.500l4 5M39 14.500l-4 5" stroke={saffron} strokeWidth="3.6" strokeLinecap="round" /></>],
  // A person whose chest is their voice.
  voice: [sky, <><circle cx="24" cy="14.5" r="6.5" fill={saffron} /><path d="M8 41v-3c0-8 6.5-13.5 16-13.500S40 30 40 38v3a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1Z" fill={indigo} /><path d="M17 34v3M24 30.500V38M31 34v3" stroke={white} strokeWidth="3.2" strokeLinecap="round" /></>],
  // One centre, joined to every agent around it.
  agents: [ink, <><path d="M24 12v24M12 24h24" stroke={sky} strokeWidth="3" /><rect x="18.5" y="6" width="11" height="11" rx="3.5" fill={sky} /><rect x="18.5" y="31" width="11" height="11" rx="3.5" fill={sky} /><rect x="6" y="18.5" width="11" height="11" rx="3.5" fill={white} /><rect x="31" y="18.5" width="11" height="11" rx="3.5" fill={white} /><rect x="18.5" y="18.5" width="11" height="11" rx="2" fill={saffron} transform="rotate(45 24 24)" /></>],
  // An open book of guides.
  skills: [saffron, <><path d="M24 15c-4-3.2-9-4.5-15-4.5a1.5 1.5 0 0 0-1.5 1.5v21A1.5 1.5 0 0 0 9 34.5c6 0 11 1.3 15 4.5Z" fill={white} /><path d="M24 15c4-3.2 9-4.5 15-4.5a1.5 1.5 0 0 1 1.5 1.5v21a1.5 1.5 0 0 1-1.5 1.5c-6 0-11 1.3-15 4.5Z" fill={ink} /><path d="M13 18.5c2.3.2 4.3.7 6 1.5M13 25.5c2.3.2 4.3.7 6 1.5" fill="none" stroke={saffron} strokeWidth="3" strokeLinecap="round" /></>],
};

/** Always sits next to the tool's name, so screen readers skip it. */
export const Mark = ({ tool }: { tool: string }) => {
  const [tile, drawing] = marks[tool];
  return <svg className="mark" viewBox="0 0 48 48" width="32" height="32" aria-hidden="true"><rect width="48" height="48" fill={tile} />{drawing}</svg>;
};
