"use client";

import { useState } from "react";

const deliveries = [
  { id: "whisper", label: "Whisper", note: "Close to the villain's ear" },
  { id: "cold", label: "Cold", note: "Quiet, with no hurry at all" },
  { id: "shout", label: "Shout", note: "Across the whole street" },
] as const;

type Delivery = (typeof deliveries)[number]["id"];

const line = [
  ["భయపడటం", "నాకు", "రాదు..."],
  ["భయపెట్టడం", "నీకు", "చేతకాదు!"],
];

export function Stage({ children }: { children: React.ReactNode }) {
  const [delivery, setDelivery] = useState<Delivery>("cold");
  const note = deliveries.find((d) => d.id === delivery)?.note;
  let index = 0;

  return (
    <section className="stage" data-delivery={delivery} aria-labelledby="title">
      <div className="glow" aria-hidden="true" />
      {children}
      <div className="performance">
        <p className="spoken" lang="te">
          {line.map((row) => (
            <span className="row" key={row[0]}>
              {row.map((word) => (
                <span
                  className="word"
                  key={word}
                  style={{ "--i": index++ } as React.CSSProperties}
                >
                  {word}{" "}
                </span>
              ))}
            </span>
          ))}
        </p>
        <p className="meaning">
          I don&rsquo;t know how to fear. You don&rsquo;t know how to cause it.
        </p>
        <fieldset className="deliveries">
          <legend>How should it land?</legend>
          <div className="options">
            {deliveries.map((d) => (
              <label key={d.id} className={`option ${d.id}`}>
                <input
                  type="radio"
                  name="delivery"
                  value={d.id}
                  checked={delivery === d.id}
                  onChange={() => setDelivery(d.id)}
                />
                <span>{d.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="note" aria-live="polite">
          {note}
        </p>
      </div>
    </section>
  );
}

const steps = [
  {
    name: "Calm",
    te: "ఇక్కడి నుంచి వెళ్ళిపో.",
    en: "Leave this place.",
  },
  {
    name: "Firm",
    te: "వెళ్ళిపో... ఇంకా టైమ్ ఉంది.",
    en: "Leave. You still have time.",
  },
  {
    name: "Threatening",
    te: "వెళ్ళే దారి నీకు తెలుసు... పంపించడం నాకు తెలుసు.",
    en: "You know the way out. I know how to send you.",
  },
  {
    name: "Explosive",
    te: "నడిచి వచ్చావ్... నడిచి వెళ్ళే ఛాన్స్ ఇదే లాస్ట్!",
    en: "You walked in. This is your last chance to walk out.",
  },
];

export function Push() {
  const [level, setLevel] = useState(0);
  const step = steps[level];

  return (
    <div className="push" data-level={level}>
      <div className="push-line" aria-live="polite">
        <p className="spoken" lang="te">
          {step.te}
        </p>
        <p className="meaning">{step.en}</p>
      </div>
      <div className="dial">
        <label htmlFor="intensity">Intensity</label>
        <output htmlFor="intensity">{step.name}</output>
        <input
          id="intensity"
          type="range"
          min={0}
          max={steps.length - 1}
          step={1}
          value={level}
          aria-valuetext={step.name}
          onChange={(e) => setLevel(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
