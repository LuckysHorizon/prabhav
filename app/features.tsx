import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./studio/icons.tsx";
import "./features.css";

type Feature = { name: string; what: string; href: string; size?: "wide" | "broad" | "full"; show: ReactNode };

const wave = [5, 9, 16, 24, 14, 30, 20, 36, 26, 14, 32, 22, 38, 18, 28, 12, 22, 32, 16, 26, 10, 18, 8];
const Wave = ({ tone }: { tone: string }) => <span className="f-wave" data-tone={tone}>{wave.map((h, i) => <i key={i} style={{ height: `${tone === "new" ? wave[(i + 6) % wave.length] : h}px` }} />)}</span>;

/** Everything Prabhav can do. Each picture shows the thing itself, made from real letters and frames. */
export const features: Feature[] = [
  {
    name: "Edit by asking", href: "/editor", size: "wide", what: "Say what you want changed. An agent makes the cuts, captions and voices on a real timeline.",
    show: <div className="f-edit"><p>Cut the pauses, and make it punchy</p><div className="f-tracks"><span><b /><b /><b /></span><span><i style={{ flex: 3 }} /><i style={{ flex: 5 }} /><i style={{ flex: 2 }} /><i style={{ flex: 4 }} /></span><span><u /><u /><u /></span></div></div>,
  },
  {
    name: "One long video, several Shorts", href: "/shorts#long", size: "broad", what: "Sarvam listens to a talk and picks up to five moments that stand on their own.",
    show: <div className="f-long"><span className="f-reel"><i /><b /><i /><b /><i /><b /><i /></span><span className="f-cuts"><img src="/samples/look-poster.jpg" alt="" width={720} height={1280} loading="lazy" /><img src="/samples/short.jpg" alt="" width={720} height={1280} loading="lazy" /><img src="/samples/look-signal.jpg" alt="" width={720} height={1280} loading="lazy" /></span></div>,
  },
  {
    name: "Hear what your video shows", href: "/describe", size: "broad", what: "A voice describes the picture in the pauses, for people who can’t see it or can’t look right now.",
    show: <div className="f-describe"><img src="/samples/talk.jpg" alt="" width={720} height={1280} loading="lazy" /><div><p>A hand pours milky tea from a steel kettle into a row of small glasses.</p><span><i /><b /><i /><b /><i /></span></div></div>,
  },
  {
    name: "Do it all by talking", href: "/saathi", size: "wide", what: "Tap anywhere and say what you want. Saathi, a voice guide, opens your video, describes it, changes it and saves it.",
    show: <div className="f-saathi"><p lang="hi">मेरा चेहरा फ्रेम में है क्या?</p><span>Tap to talk</span></div>,
  },
  {
    name: "An agent that opens your video to everyone", href: "/access", size: "wide", what: "It checks a video for people who can’t hear it, can’t see it or are harmed by flashing. Then it adds the captions and descriptions that are missing.",
    show: <div className="f-access"><img src="/samples/talk.jpg" alt="" width={720} height={1280} loading="lazy" /><div><p>Add captions in Telugu</p><dl><div><dt>Can’t hear it</dt><dd><Icon name="done" />Fixed</dd></div><div><dt>Can’t see it</dt><dd data-open><Icon name="add" />Needs something</dd></div><div><dt>Flashing</dt><dd><Icon name="done" />Works</dd></div></dl></div></div>,
  },
  {
    name: "Use Prabhav from Cowork, or any agent", href: "/agents", size: "broad", what: "Connect your agent once, then just ask. It checks and translates captions, finds a voice and directs a line.",
    show: <div className="f-cowork"><p>Prabhav, check my captions</p><div><span><Icon name="done" />Used Prabhav</span><p lang="hi">यह यादगिरी की चाय की दुकान है।</p><span>On screen <s>0.6 s</s> <b>1.2 s</b></span></div></div>,
  },
  {
    name: "Film dialogue, performed", href: "/studio", size: "wide", what: "Describe a scene and hear three original takes. Push them until one lands.",
    show: <p className="f-line" lang="te"><span>భయపడటం నాకు రాదు...</span> <strong>భయపెట్టడం నీకు చేతకాదు!</strong></p>,
  },
  {
    name: "The same video, another language", href: "/revoice", size: "broad", what: "Re-voice a video of up to 90 seconds in 11 languages.",
    show: <div className="f-tongues"><img src="/samples/talk.jpg" alt="" loading="lazy" /><p><span lang="hi">हिन्दी</span><span lang="te">తెలుగు</span><span lang="bn">বাংলা</span><span lang="ml">മലയാളം</span></p></div>,
  },
  {
    name: "Your own voice", href: "/#voice", size: "broad", what: "Lend it for ten seconds, and it performs every line you write.",
    show: <div className="f-voice"><Wave tone="you" /><Wave tone="new" /></div>,
  },
  {
    name: "Captions in 23 languages", href: "/editor", size: "wide", what: "Timed to every word, in six styles and 13 open-source fonts, or in English letters.",
    show: <p className="f-words"><span lang="te">చాయ్</span><span lang="hi">चाय</span><span lang="ta">டீ</span><strong>chai</strong><span lang="bn">চা</span><span lang="pa">ਚਾਹ</span><span lang="gu">ચા</span><span lang="kn">ಚಹಾ</span><span lang="ml">ചായ</span></p>,
  },
  {
    name: "Send a voice message that means it", href: "/message", size: "full", what: "Write it like a text. It finds the feeling, says it in the voice you choose, and you share it.",
    show: <div className="f-talk"><p>Amma, I reached safely ❤️</p><p lang="te">అమ్మా, నేను సేఫ్‌గా చేరుకున్నా.</p></div>,
  },
  {
    name: "Clips into a Short", href: "/shorts", what: "Drop in your clips. Prabhav writes the words, voices them and cuts to the voice.",
    show: <div className="f-clips"><img src="/samples/look-kolam.jpg" alt="" width={720} height={1280} loading="lazy" /><img src="/samples/look-poster.jpg" alt="" width={720} height={1280} loading="lazy" /><img src="/samples/short.jpg" alt="" width={720} height={1280} loading="lazy" /><img src="/samples/look-signal.jpg" alt="" width={720} height={1280} loading="lazy" /></div>,
  },
  {
    name: "Direct every line", href: "/editor", what: "Eight moods and three paces, one line at a time.",
    show: <p className="f-moods"><span>Whisper</span><span>Cold</span><span>Shout</span></p>,
  },
  {
    name: "Scan a script page", href: "/studio", what: "Scan with your camera, or upload a photo or PDF. It becomes a scene you can hear.",
    show: <div className="f-page"><i /><i /><p>You came back.</p><i /><i /></div>,
  },
  {
    name: "A partner to rehearse with", href: "/rehearse", what: "Say your line aloud, and an AI scene partner answers in character.",
    show: <div className="f-talk"><p lang="hi">मैंने आपका पुराना स्कूटर बेच दिया।</p><p lang="hi">क्या? मुझसे पूछा तक नहीं!</p></div>,
  },
  {
    name: "Speak instead of typing", href: "/studio", what: "Talk the way you do. The “um”s are left out, and what you meant stays.",
    show: <div className="f-speak"><span><Icon name="mic" /></span><p><s>Um, so,</s> a father waits <s>like,</s> at the last bus stop</p></div>,
  },
  {
    name: "A pitch video", href: "/studio", what: "Turn your best take into a short film card, ready to send.",
    show: <div className="f-pitch"><span><Icon name="play" solid /></span><p lang="te">నేను నీ టైమ్‌తో వచ్చా.</p></div>,
  },
];

export function Features({ open }: { open: boolean }) {
  return (
    <section className="features" id="features" aria-labelledby="features-title">
      <h2 id="features-title">Everything you can make</h2>
      <ul>
        {features.map((f) => (
          <li key={f.name} data-size={f.size}>
            <div className="f-show" aria-hidden="true">{f.show}</div>
            <h3>{open ? <Link href={f.href}>{f.name}</Link> : f.name}</h3>
            <p>{f.what}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
