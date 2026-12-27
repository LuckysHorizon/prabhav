import Link from "next/link";
import { answer } from "../lib/connector.ts";
import { repo, skills } from "../lib/skills.ts";
import { Copy } from "./agents/copy.tsx";
import { Demo, type Answers } from "./connect-demo.tsx";
import { agents, Logo, Owners, skillLogo, slug } from "./logos.tsx";
import "./connect.css";

/** Asks our own connector, the way an agent would. */
async function ask(name: string, args: object) {
  const reply = await answer({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, String) as { result: { content: { text: string }[]; isError: boolean } };
  if (reply.result.isError) throw new Error(reply.result.content[0].text);
  return JSON.parse(reply.result.content[0].text);
}
const shown = (vtt: string) => [...vtt.matchAll(/([\d:.]+) --> ([\d:.]+)\n(.+)/g)].map(([, from, to, text]) => {
  const at = (t: string) => t.split(":").reduce((sum, n) => sum * 60 + Number(n), 0);
  return { text, seconds: at(to) - at(from) };
});
const captions = "WEBVTT\n\n00:00:01.000 --> 00:00:01.600\nThis is Yadgiri's tea stall.\n\n00:00:03.000 --> 00:00:04.000\nHe has poured tea here every morning\n\n00:00:06.500 --> 00:00:09.000\nTwo cups, please.\n";

const picks = [
  ["direct-emotion", "Direct emotion", "Give each part of a line its own feeling, so it sounds acted."],
  ["perform-telugu", "Perform Telugu", "Voices, sighs and words that sound natural in Telugu."],
  ["caption-indian-languages", "Caption Indian languages", "Readable captions in scripts that break in the wrong places."],
  ["clone-voice-with-consent", "Clone a voice with consent", "Copy a voice only when its owner has said yes."],
  ["describe-video-aloud", "Describe a video aloud", "Say what the picture shows, in the pauses."],
  ["control-ai-costs", "Control AI costs", "Spending limits that hold when many people arrive."],
];

/** For people who already work with an agent. The answers in the example come from our connector when the site is built. */
export async function Connect() {
  const [voices, checked, line] = await Promise.all([
    ask("find_voice", { language: "te-IN", speaker: "woman" }), ask("check_captions", { captions }),
    ask("direct_line", { language: "te-IN", speaker: "woman", beats: [{ text: "వచ్చావా! నీ కోసం ఎంతసేపు ఎదురుచూశానో.", emotion: "warm" }, { text: "ఇక వెళ్ళిపో.", emotion: "cold" }] }),
  ]);
  const before = shown(captions), after = shown(checked.mended_vtt);
  const answers: Answers = {
    voices: voices.voices.slice(0, 3).map((v: { id: string; name: string; manner: string; home: string }) => ({ id: v.id, name: v.name, about: v.home === "Telugu" ? `${v.manner}, at home in Telugu` : `${v.manner}, ${v.home} accent` })),
    captions: before.map((c, i) => ({ text: c.text, was: c.seconds, now: after[i].seconds })),
    line: [{ feeling: "Warm", text: "వచ్చావా! నీ కోసం ఎంతసేపు ఎదురుచూశానో." }, { feeling: "Cold", text: "ఇక వెళ్ళిపో." }], listen: new URL(line.listen).pathname + new URL(line.listen).hash,
  };
  return (
    <section className="connect" id="agents" aria-labelledby="connect-title">
      <div className="connect-top">
        <div className="intro">
          <h2 id="connect-title">Works from the agent you already use</h2>
          <p>Connect Prabhav once, then ask in your own words. Your agent checks captions, finds voices and directs lines for you, with no key and no account.</p>
        </div>
        <Link className="button" href="/agents">Connect your agent</Link>
      </div>
      <ul className="connect-agents" aria-label="Setup steps for each agent">
        {agents.map((a) => <li key={a.name}><Link href={`/agents#${slug(a.name)}`}><Logo src={a.logo} size={36} /><span>{a.name}</span></Link></li>)}
      </ul>
      <Demo answers={answers} />

      <div className="learn">
        <div>
          <h3>Teach it to work in Indian languages</h3>
          <p>{skills().length} free skills hold what we learned building Prabhav with Sarvam&rsquo;s tools. One command adds them to your agent.</p>
          <Copy text={`npx skills add ${repo}`} what="the command that adds every skill" />
          <Link className="button light" href="/skills">See all {skills().length} skills</Link>
        </div>
        <ul>{picks.map(([id, name, what]) => <li key={id}><Link href={`/skills/${id}`}><Logo src={skillLogo(id)} size={32} /><strong>{name}</strong><span>{what}</span></Link></li>)}</ul>
      </div>
      <Owners />
    </section>
  );
}
