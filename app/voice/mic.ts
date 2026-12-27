/** One microphone, one listener. While a page records, the voice agent lets go of it, and takes it back after. */
export const lendMic = (taken: boolean) => { if (typeof window !== "undefined") dispatchEvent(new CustomEvent("prabhav-mic", { detail: taken })); };
