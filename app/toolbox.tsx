"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Mark } from "./marks.tsx";
import "./toolbox.css";

type Tool = { id: string; name: string; href: string; go: string; line: string; can: [string, string][]; bring: string; get: string; know: string };

/** Every tool with all it can do. Each line is something the tool does today: change it here when the tool changes. */
export const toolbox: Tool[] = [
  {
    id: "make", name: "Make my video", href: "/make", go: "Make my video", line: "Add your clips and get a finished video back",
    can: [
      ["Start with what you filmed", "One clip of you talking, or up to 12 clips and photos of anything. There’s no timeline to learn."],
      ["Get a finished video", "Long pauses go, captions and a title go on, and a wide video is framed to fill a phone."],
      ["Have it narrated", "If nobody talks, it asks what your clips are about. Then an AI voice tells the story in any of 11 languages."],
      ["Switch things off", "See a list of what was done, and turn off anything you don’t like."],
      ["Change it five ways", "Words, Voice, Look, Music and Ask. Say what you want in any language, and it’s done."],
      ["Post it", "Pick a cover and a title, and copy the post and hashtags, written from what you said."],
    ],
    bring: "Phone clips, photos, or both", get: "A tall video, a cover picture, titles and a post", know: "Titles are written from what is said, and a machine can mishear. Read them before you post.",
  },
  {
    id: "editor", name: "Editor", href: "/editor", go: "Open the editor", line: "Edit a video by asking, or by hand",
    can: [
      ["Ask for any edit", "Say “cut the pauses and make it punchy” in any language. The agent does it on the timeline while you watch, and one press undoes it all."],
      ["Edit by hand", "Cut, trim, split, reorder, change speed, layer pictures and animate with keyframes. There are shortcuts for people who edit fast."],
      ["Add captions", "Timed to every word, in 23 languages, six styles and 13 fonts. Or in English letters, the way people type in a chat."],
      ["Change the voice", "Give the video a new voice in any of 11 languages, or use your own."],
      ["Direct each line", "Have one line whispered, cold, shouted or sad, and slower or faster. Your last eight takes are kept."],
      ["Give it a look", "Poster puts giant words behind the person. Signal lights up each word. Kolam draws with dots and one looping line."],
    ],
    bring: "Videos, photos and sound", get: "An MP4, and captions as an .srt file", know: "Your files and your project stay in your browser, so you can close the page and come back.",
  },
  {
    id: "shorts", name: "Shorts", href: "/shorts", go: "Make a Short", line: "Turn clips, or one long video, into Shorts",
    can: [
      ["Start from clips", "Add up to 12 videos or pictures. Prabhav looks at them, picks the shots, writes the words, performs them and cuts to the voice."],
      ["Start from a long video", "It listens to a talk, podcast or lesson, 15 minutes at a time, and finds up to five parts that make sense on their own."],
      ["Use a template", "Hook and twist, film pitch, three things, local business, or before and after. You can write your own too."],
      ["Copy a pace you like", "Show it a video, and it copies only when the cuts fall. Never the pictures, words or sound."],
      ["Keep the facts right", "Names, numbers, times and prices are checked against what you told it."],
      ["Frame it tall", "It finds the person in a wide video and keeps them in the middle."],
    ],
    bring: "Phone clips and a few sentences, or one long video", get: "A tall video with captions, ready to post", know: "Change any shot, line or voice before you download it, or carry on in the editor.",
  },
  {
    id: "revoice", name: "Re-voice", href: "/revoice", go: "Change a language", line: "Make a video speak another language",
    can: [
      ["Speak 11 languages", "It understands speech in 23 languages, and gives the video a new voice in any of 11."],
      ["Keep the timing", "Each new line is written to fit its moment, then placed where the old one was."],
      ["Handle two people", "Each person gets a voice of their own."],
      ["Choose a feeling", "Set how each line is said, and pick from voices you can hear first."],
      ["Fix any line", "Correct what it heard or change the new words. Only what changed is recorded again."],
      ["Keep the background", "The sound between the lines stays, and captions can be added."],
    ],
    bring: "A video of up to 90 seconds where someone speaks", get: "The same video in a new language, and its captions", know: "Lips don’t move to match the new voice, so it suits demos and lessons better than close-ups.",
  },
  {
    id: "message", name: "Voice message", href: "/message", go: "Write a voice message", line: "Send your words in a voice that means them",
    can: [
      ["Write the way you text", "Any mix of languages, with emoji. Telugu or Hindi typed in English letters is read as Telugu or Hindi."],
      ["Let it find the feeling", "It reads what you mean, sentence by sentence: loving, sad, worried, happy with a laugh, or simply calm."],
      ["Choose the voice", "Hear every voice for free, or read a few lines aloud and use your own."],
      ["Say it in another language", "Write in English, and your grandmother hears Tamil. It speaks 11 languages."],
      ["Change how it’s said", "Give any sentence another feeling, or make it slower or quicker."],
      ["Send it", "Share it to WhatsApp or anywhere, or download it."],
    ],
    bring: "A message of up to 800 characters, typed or spoken", get: "A voice message as a small sound file", know: "It listens back to check that your words are all there. Listen once yourself before you send it.",
  },
  {
    id: "studio", name: "Dialogue", href: "/studio", go: "Write a dialogue", line: "Describe a scene, and hear its lines performed",
    can: [
      ["Start your way", "Type the scene, say it, or scan up to five pages of a script, printed or handwritten."],
      ["Answer a question or two", "It asks only what your scene leaves out, up to three questions. You can skip them."],
      ["Hear three takes", "Three original lines, each with its own attitude, acted by Sarvam’s latest TTS model."],
      ["Push a line", "Ask for more intense, shorter or more local, and hear a new take."],
      ["Sound like a place", "Thirteen local ways of speaking, such as Telangana, Mumbai and Madurai."],
      ["Take it further", "Hear the line in another language or in your own voice, and turn it into a pitch video."],
    ],
    bring: "A scene, in any mix of languages", get: "Performed lines with their meaning, and a short pitch video", know: "The local forms haven’t been checked by speakers from each place yet, so have someone from there read them.",
  },
  {
    id: "rehearse", name: "Rehearse", href: "/rehearse", go: "Rehearse a scene", line: "Practise a scene with a partner who answers",
    can: [
      ["Set the scene", "Say what is happening and who you both play. It suggests a first line if you don’t have one."],
      ["Speak your lines", "Your AI partner stays in character and answers what you really said."],
      ["Interrupt", "Cut in whenever you like, as people do."],
      ["Get a note", "Say “cut” for a short note on how you said it."],
      ["Bring a line you made", "Take a line from Dialogue and act it out here."],
      ["Keep the script", "Both sides are written down, so you can copy what you came up with."],
    ],
    bring: "A scene, a microphone and a quiet place", get: "A live practice scene, and its script", know: "Each scene lasts up to 80 seconds. Your voice goes straight to Sarvam, which may keep a record of the call.",
  },
  {
    id: "describe", name: "Describe", href: "/describe", go: "Describe a video", line: "Hear what a video shows",
    can: [
      ["Describe the picture", "A voice says who, what and where in the pauses, in any of 11 languages."],
      ["Wait when it must", "If a pause is too short, the picture holds still until the line is finished. Or keep to the pauses only."],
      ["Check itself", "Every line is compared with the picture again. The ones it isn’t sure of are marked for you."],
      ["Answer questions", "Ask “Is my face in the frame?” or “Is it too dark?” at any moment."],
      ["Change any line", "Rewrite, add or remove lines, then update the video."],
      ["Work without looking", "Every control has a spoken name and works from a keyboard."],
    ],
    bring: "A video of up to 90 seconds, with or without speech", get: "The described video, its script, a description file and alt text for your post", know: "It can be wrong about what it sees, so check before you share.",
  },
  {
    id: "access", name: "Access", href: "/access", go: "Check a video", line: "Find who your video leaves out, and fix it",
    can: [
      ["Check three things", "Can someone who can’t hear follow it? Can someone who can’t see? Could its flashing hurt anyone?"],
      ["Tell it who it’s for", "“My grandmother can’t hear. Add Telugu captions.” Say it in any language."],
      ["Add captions", "Clear words on a dark strip, in the language that person reads."],
      ["Add descriptions", "A voice that says what the picture shows."],
      ["Show an honest report", "It says “Fixed” only when the finished video really has the captions or the voice."],
      ["Ask before it acts", "It reports first, then asks what you want added. You can stop it at any time."],
    ],
    bring: "A video of up to 90 seconds, and who it is for", get: "A new copy, a caption file and a text version", know: "It finds flashing but can’t remove it. Your own video isn’t changed.",
  },
  {
    id: "saathi", name: "Saathi", href: "/saathi", go: "Talk to Saathi", line: "Do it all by talking",
    can: [
      ["Use the whole screen", "On her own page the screen is one big button, so there is nothing to find."],
      ["Open videos by voice", "Show her your folder once. Then say “open the second one” or “the newest”."],
      ["Describe and change", "“Describe my video.” “Make line two shorter.” “Undo.” “Save it.”"],
      ["Talk hands-free", "After the first taps your voice is enough, in 11 languages. Start talking and she goes quiet."],
      ["Take her to any page", "Press Talk to Saathi anywhere, and she opens tools, chooses and presses buttons while you watch."],
      ["Stay in charge", "She asks before anything that can’t be undone, and “stop” always works."],
    ],
    bring: "Your voice. You can type instead", get: "The finished video, saved to your device", know: "She works with your own screen reader too. Nothing is sent while nobody is speaking.",
  },
  {
    id: "voice", name: "Your voice", href: "#voice", go: "Lend your voice", line: "Have your own voice say every line",
    can: [
      ["Lend it in ten seconds", "Read a short passage aloud, and Prabhav makes an AI copy of your voice."],
      ["Speak 11 languages", "Your copy speaks the ones you don’t."],
      ["Use it across tools", "It can perform your dialogues and Shorts, and speak in the videos you edit."],
      ["Let an actor lend theirs", "They read the passage, and you hear your lines the way they would say them."],
      ["Copy from your video", "Bring your own clip along with your spoken permission. It goes ahead only if both sound like one person."],
      ["Keep it safe", "The passage has three words picked just then, so an old recording can’t be used."],
    ],
    bring: "Ten seconds and a quiet place", get: "Your lines, spoken in your voice", know: "We don’t keep it. The mood comes from your recording, so read it the way you want to sound.",
  },
  {
    id: "agents", name: "Agents", href: "/agents", go: "Connect your agent", line: "Use Prabhav from Cowork, Claude or Cursor",
    can: [
      ["Check captions", "It finds the ones that are too fast, short, long or overlapping, and mends their times without changing a word."],
      ["Translate captions", "Into any of 23 languages, keeping every time."],
      ["Find a voice", "It lists voices for a language, with a link to hear each one."],
      ["Direct a line", "It turns a line and its feelings into what the voice needs, with a link to hear it acted."],
      ["Open the right tool", "It gives you a link that opens the tool you need."],
      ["Learn 24 skills", "Guides on emotion, Telugu, captions, dubbing, dialects and more. Any agent can install them."],
    ],
    bring: "An agent that supports MCP", get: "Answers and links in your own chat", know: "No key and no account. It works with text, so your video never goes to your agent through Prabhav.",
  },
];

/** One tool at a time, with its real screen and everything it can do. Every panel is in the page, so search and find-in-page reach them all. */
export function Toolbox({ open }: { open: boolean }) {
  const [now, setNow] = useState(0), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: KeyboardEvent) => {
    const last = toolbox.length - 1;
    const next = { ArrowDown: now + 1, ArrowRight: now + 1, ArrowUp: now - 1, ArrowLeft: now - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = (next + toolbox.length) % toolbox.length;
    setNow(to); tabs.current[to]?.focus();
  };
  return (
    <section className="toolbox" id="toolbox" aria-labelledby="toolbox-title">
      <div className="intro">
        <h2 id="toolbox-title">Prabhav’s tools</h2>
        <p>Pick one to see all it can do, what to bring and what you take away.{open && <> New here? <Link href="/editor#sample">Start with our sample video</Link>.</>}</p>
      </div>
      <div className="tb">
        <div className="tb-tabs" role="tablist" aria-label="Prabhav’s tools" onKeyDown={move}>
          {toolbox.map((t, i) => (
            <button key={t.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`tb-${t.id}`} aria-controls={`tb-${t.id}-panel`} aria-selected={i === now} tabIndex={i === now ? 0 : -1} onClick={() => setNow(i)}>
              <Mark tool={t.id} />{t.name}
            </button>
          ))}
        </div>
        {toolbox.map((t, i) => (
          <div key={t.id} className="tb-panel" role="tabpanel" id={`tb-${t.id}-panel`} aria-labelledby={`tb-${t.id}`} hidden={i !== now}>
            <div className="tb-top">
              <div>
                <Mark tool={t.id} />
                <h3>{t.line}</h3>
                {open && <Link className="button" href={t.href}>{t.go}</Link>}
              </div>
              <picture>
                <source media="(max-width: 40rem)" srcSet={`/tools/screens/${t.id}-phone.jpg`} width={390} height={430} />
                <img src={`/tools/screens/${t.id}.jpg`} alt={`${t.name} in Prabhav`} width={1280} height={800} loading="lazy" />
              </picture>
            </div>
            <ul>{t.can.map(([name, what]) => <li key={name}><h4>{name}</h4><p>{what}</p></li>)}</ul>
            <dl>
              <div><dt>You bring</dt><dd>{t.bring}</dd></div>
              <div><dt>You get</dt><dd>{t.get}</dd></div>
              <div><dt>Good to know</dt><dd>{t.know}</dd></div>
            </dl>
          </div>
        ))}
        <noscript><style>{".tb-tabs{display:none!important}.tb-panel[hidden]{display:grid!important}"}</style></noscript>
      </div>
    </section>
  );
}
