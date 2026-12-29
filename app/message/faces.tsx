import type { Feeling } from "../../lib/feelings.ts";

const ink = "#1e2033", white = "#fff";
const line = { fill: "none", stroke: ink, strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const eyes = <><circle cx="11.5" cy="13.500" r="1.700" fill={ink} /><circle cx="20.500" cy="13.500" r="1.700" fill={ink} /></>;

/** One face for each way the voice can sound, all drawn on the same head. [colour, features] */
const faces: Record<Feeling, [string, React.ReactNode]> = {
  calm: ["#c7d2fe", <>{eyes}<path {...line} d="M11.500 20.500c2.600 1.300 6.400 1.300 9 0" /></>],
  warm: ["#ffb27d", <><path {...line} d="M9 14c1.200-2 3.800-2 5 0M18 14c1.200-2 3.800-2 5 0M11 19.500c2.400 3 7.600 3 10 0" /></>],
  joyful: ["#ffd166", <>{eyes}<path d="M9.500 18h13c0 4.200-2.800 7-6.500 7s-6.500-2.800-6.500-7Z" fill={ink} /></>],
  laugh: ["#ffc233", <><path {...line} d="m9 11.500 4 2-4 2M23 11.500l-4 2 4 2" /><path d="M9 18h14c0 4.600-3 7.500-7 7.500S9 22.600 9 18Z" fill={ink} /><path d="M12 24c1-1.800 7-1.800 8 0-2.200 2-5.800 2-8 0Z" fill="#ff7a6b" /></>],
  sad: ["#9db4ff", <>{eyes}<path {...line} d="M11.500 22.500c2.400-2.800 6.600-2.800 9 0" /></>],
  sigh: ["#b4bfe6", <><path {...line} d="M9 14c1.200 1.500 3.800 1.500 5 0M18 14c1.200 1.500 3.800 1.500 5 0" /><ellipse cx="14.500" cy="21.500" rx="2" ry="1.700" fill={ink} /><path {...line} strokeWidth="1.800" d="M19.500 21.500h4" /></>],
  cry: ["#8fb0ff", <>{eyes}<path {...line} d="M12 23.500c2-2.600 6-2.600 8 0" /><path d="M10.500 17c1.500 2 2.200 3 2.200 4.200a2.200 2.200 0 0 1-4.400 0c0-1.200.700-2.200 2.200-4.200Z" fill={white} /></>],
  afraid: ["#cdbcff", <><circle cx="11.500" cy="13.500" r="3.200" fill={white} /><circle cx="20.500" cy="13.500" r="3.200" fill={white} />{eyes}<path {...line} d="M10.500 22c1.400-1.600 2.400 1.200 3.700 0s2.300 1.200 3.600 0 2.300 1.200 3.700 0" /></>],
  unsure: ["#e3d3f5", <>{eyes}<path {...line} d="M9 10.500h4.500M18.500 9.200l4.500-1.400M12 22l8-2" /></>],
  angry: ["#ff8a78", <><path {...line} d="m8.500 10 5 2.300M23.500 10l-5 2.300M11.500 22.500c2.400-2.600 6.600-2.600 9 0" /><circle cx="12" cy="15" r="1.700" fill={ink} /><circle cx="20" cy="15" r="1.700" fill={ink} /></>],
  cold: ["#a9d9e6", <><path {...line} d="M9 12.500h5M18 12.500h5M11.500 21.500h9" /><circle cx="11.800" cy="14.800" r="1.500" fill={ink} /><circle cx="20.200" cy="14.800" r="1.500" fill={ink} /></>],
  whisper: ["#dfe2f0", <>{eyes}<ellipse cx="14" cy="21" rx="1.700" ry="2" fill={ink} /><path {...line} strokeWidth="1.800" d="M18.500 18.500c1.300 1.500 1.300 3.500 0 5M21.800 17.500c1.700 2 1.700 5 0 7" /></>],
  shout: ["#ff7a4d", <><path {...line} d="m9 11 4 2.300-4 2M23 11l-4 2.300 4 2" /><ellipse cx="16" cy="21.500" rx="4.200" ry="4.600" fill={ink} /></>],
};
export const colourOf = (feeling: Feeling) => faces[feeling][0];
/** Always stands beside the feeling's name, so screen readers skip it. */
export const Face = ({ feeling }: { feeling: Feeling }) => <svg className="vm-face" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill={faces[feeling][0]} />{faces[feeling][1]}</svg>;
