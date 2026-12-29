"use client";

import { useEffect, useState } from "react";
import { Long } from "./long.tsx";
import { Maker } from "./maker.tsx";

const ways = { clips: "Several clips", long: "One long video" };
type Way = keyof typeof ways;

/** The two ways to a Short. Both stay open, so looking at one never loses work in the other. */
export function Start() {
  const [way, setWay] = useState<Way>("clips");
  useEffect(() => {
    const read = () => setWay(location.hash.startsWith("#long") ? "long" : "clips");
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return (
    <>
      <div className="ways" role="radiogroup" aria-label="What are you starting with?">
        {(Object.keys(ways) as Way[]).map((w) => (
          <label key={w}><input type="radio" name="way" checked={way === w} onChange={() => { setWay(w); history.replaceState(null, "", w === "long" ? "#long" : location.pathname); }} /><span>{ways[w]}</span></label>
        ))}
      </div>
      <div className="desk" hidden={way !== "clips"}><Maker /></div>
      <div className="desk" hidden={way !== "long"}><Long /></div>
    </>
  );
}
