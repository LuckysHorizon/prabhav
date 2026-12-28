"use client";

import { useRef, useState } from "react";
import { Icon } from "../studio/icons.tsx";

/** [starts at, in seconds, what the voice was asked for, the line, its meaning] */
const scene: [number, string, string, string, string][] = [
  [0, "Joyful, with a laugh", "joyful", "నాన్నా! మొదటి జీతం వచ్చింది నాన్నా! ఇప్పుడే, ఇప్పుడే అకౌంట్‌లో పడింది!", "Dad! My first salary came, Dad! Just now, it just reached my account!"],
  [6.54, "Warm", "warm", "నీకో వాచీ కొన్నా. ఆ పాతది ఇంక పెట్టుకోకు, సరేనా?", "I bought you a watch. Don’t wear that old one any more, okay?"],
  [11.49, "Unsure", "unsure", "ఏంటి నాన్నా... ఏం మాట్లాడవ్?", "What is it, Dad... why don’t you say anything?"],
  [13.98, "Whisper", "whisper", "తెలుసు. నువ్వు ఫోన్ ఎత్తవని తెలుసు.", "I know. I know you won’t pick up."],
  [17.18, "Sad, crying", "sad", "ఏడాదైంది నాన్నా... అయినా రోజూ నీ నంబర్‌కే ఫోన్ చేస్తున్నా.", "It’s been a year, Dad... and I still call your number every day."],
  [23.3, "Shout", "shout", "ఒక్కసారి... ఒక్కసారి ఎత్తు నాన్నా!", "Just once... pick up just once, Dad!"],
  [27.28, "Whisper", "whisper", "సరే... రేపు మళ్ళీ చేస్తా. గుడ్ నైట్, నాన్నా.", "Okay... I’ll call again tomorrow. Good night, Dad."],
];

/** [starts at, the sentence, its meaning, how much of it was voiced, measured from the recording] */
const faded: [number, string, string, number][] = [
  [0, "ఎవరికీ చెప్పకు.", "Don’t tell anyone.", 13],
  [2.24, "వాళ్ళు మనల్ని చూస్తున్నారు.", "They’re watching us.", 53],
  [4.63, "తలుపు దగ్గర ఎవరో ఉన్నారు.", "Someone is at the door.", 84],
  [6.85, "ఊపిరి కూడా తీసుకోకు.", "Don’t even breathe.", 81],
];

function usePlayer(starts: number[]) {
  const audio = useRef<HTMLAudioElement>(null), [now, setNow] = useState(-1), [playing, setPlaying] = useState(false);
  const from = (at: number) => { const a = audio.current; if (!a) return; for (const other of document.querySelectorAll("audio")) if (other !== a) other.pause(); a.currentTime = at; void a.play(); };
  const press = () => { const a = audio.current; if (!a) return; if (a.paused) from(a.ended ? 0 : a.currentTime); else a.pause(); };
  const events = {
    ref: audio, preload: "metadata" as const,
    onPlay: () => setPlaying(true), onPause: () => setPlaying(false), onEnded: () => { setPlaying(false); setNow(-1); },
    onTimeUpdate: () => { const t = audio.current?.currentTime ?? 0; setNow(starts.findLastIndex((s) => t + 0.05 >= s)); },
  };
  return { events, now, playing, from, press };
}

export function Listen() {
  const call = usePlayer(scene.map(([at]) => at)), whisper = usePlayer(faded.map(([at]) => at));
  return (
    <div className="listen">
      <header>
        <h1>A call to Nanna</h1>
        <p>Someone rings their father with good news. One Telugu voice, seven turns of feeling, 31 seconds.</p>
        <button type="button" className="button" onClick={call.press}><Icon name={call.playing ? "pause" : "play"} solid={!call.playing} />{call.playing ? "Pause" : "Play the call"}</button>
        <audio {...call.events} src="/listen/call.wav" />
      </header>
      <ol className="listen-lines">
        {scene.map(([at, asked, tone, line, meaning], i) => (
          <li key={at} data-tone={tone} data-now={call.now === i || undefined}>
            <button type="button" onClick={() => call.from(at)}>
              <span className="listen-asked">{asked}</span>
              <strong lang="te">{line}</strong>
              <span>{meaning}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="listen-note">This is an AI voice, performed by Sarvam’s latest TTS model. We recorded it in four parts and joined them, evened out the whispers, and turned the other lines down a little so that the shout stands out.</p>

      <section aria-labelledby="faded-title">
        <h2 id="faded-title">One that went wrong</h2>
        <p>All four sentences were asked for as one whisper, in one request. The voice starts in a whisper and is talking normally by the third sentence. This is the recording exactly as it came. Two more tries did the same.</p>
        <button type="button" className="button light" onClick={whisper.press}><Icon name={whisper.playing ? "pause" : "play"} solid={!whisper.playing} />{whisper.playing ? "Pause" : "Play the whisper"}</button>
        <audio {...whisper.events} src="/listen/whisper.wav" />
        <table>
          <caption>How much of each sentence was spoken with a full voice. A true whisper has very little.</caption>
          <thead><tr><th scope="col">Sentence</th><th scope="col">Full voice</th></tr></thead>
          <tbody>{faded.map(([at, line, meaning, share], i) => (
            <tr key={at} data-now={whisper.now === i || undefined}><td><span lang="te">{line}</span><small>{meaning}</small></td><td><span className="listen-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span>{share}%</td></tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
}
