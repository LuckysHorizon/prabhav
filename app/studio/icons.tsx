const paths = {
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
  scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  add: "M12 5v14M5 12h14",
  stop: "M7 7h10v10H7Z",
  play: "M8 5.5v13l10.5-6.5L8 5.5Z",
  pause: "M8.5 6v12M15.5 6v12",
  back: "M6 6v12M18 6.5v11L9.5 12 18 6.5Z",
  undo: "M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-2",
  redo: "M15 7l4.5 4.5L15 16M19 11.5h-9a5 5 0 0 0 0 10h2",
  split: "M12 3v18M8 8 4 12l4 4M16 8l4 4-4 4",
  bin: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13",
  less: "M5 12h14",
  film: "M4 5.5h16v13H4ZM8.5 5.5v13M15.5 5.5v13",
  words: "M5 7.5V5h14v2.5M12 5v14M9.5 19h5",
  look: "M12 4c2.5 2.7 2.5 5.3 0 8-2.5-2.7-2.5-5.3 0-8ZM12 20c2.5-2.7 2.5-5.3 0-8-2.5 2.7-2.5 5.3 0 8ZM4 12c2.7-2.5 5.3-2.5 8 0-2.7 2.5-5.3 2.5-8 0ZM20 12c-2.7-2.5-5.3-2.5-8 0 2.7 2.5 5.3 2.5 8 0Z",
  key: "M12 5.5 18.5 12 12 18.5 5.5 12Z",
  done: "M5 12.5l4.5 4.5L19 7.5",
};

/** Every icon sits next to words, so screen readers skip it. */
export const Icon = ({ name, solid = false }: { name: keyof typeof paths; solid?: boolean }) => (
  <svg className="icon" data-solid={solid || undefined} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={paths[name]} /></svg>
);
