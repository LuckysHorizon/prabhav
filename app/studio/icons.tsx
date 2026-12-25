const paths = {
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
  scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  add: "M12 5v14M5 12h14",
  stop: "M7 7h10v10H7Z",
  play: "M8 5.5v13l10.5-6.5L8 5.5Z",
};

/** Every icon sits next to words, so screen readers skip it. */
export const Icon = ({ name, solid = false }: { name: keyof typeof paths; solid?: boolean }) => (
  <svg className="icon" data-solid={solid || undefined} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={paths[name]} /></svg>
);
