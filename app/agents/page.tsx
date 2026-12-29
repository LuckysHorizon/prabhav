import type { Metadata } from "next";
import Link from "next/link";
import { listed } from "../../lib/connector.ts";
import { repo, site, skills } from "../../lib/skills.ts";
import { Owners } from "../logos.tsx";
import { Shell } from "../studio/shell";
import { Clients, Copy, type Client } from "./copy.tsx";
import "./agents.css";
import { AgentsShow } from "../show/show.tsx";
import { Icon } from "../studio/icons.tsx";
import { Bento } from "./bento.tsx";
import { Names } from "./lead.tsx";

export const metadata: Metadata = {
  title: "Connect your agent | Prabhav",
  description: "Let any AI agent use Prabhav: check and translate captions, find Indian voices, direct a line, and learn from a library of skills. No key, no sign-in.",
};

const address = `${site}/api/mcp`;
const clients: Client[] = [
  { name: "Cowork", steps: ["In Sarvam’s Cowork, open Connectors and press Add Custom MCP.", "Name it Prabhav, paste this address and choose No sign-in."], code: address, what: "the address" },
  { name: "Claude", steps: ["Open Settings, then Connectors, and choose Add custom connector.", "Name it Prabhav and paste this address."], code: address, what: "the address" },
  { name: "Claude Code", note: "Run this in a terminal.", code: `claude mcp add --transport http prabhav ${address}` },
  { name: "Codex", note: "Run this in a terminal.", code: `codex mcp add prabhav --url ${address}` },
  { name: "Cursor", note: "Add this to .cursor/mcp.json in your project.", code: JSON.stringify({ mcpServers: { prabhav: { url: address } } }, null, 2), what: "the settings" },
  { name: "VS Code", note: "Add this to .vscode/mcp.json in your project.", code: JSON.stringify({ servers: { prabhav: { type: "http", url: address } } }, null, 2), what: "the settings" },
  { name: "Another agent", note: "Any agent that supports MCP over Streamable HTTP can use this address. It needs no key.", code: address, what: "the address" },
];
const asks = [
  { ask: "Check these captions and fix what’s too fast to read.", uses: "It returns a mended file, with every word as it was." },
  { ask: "Which Telugu voice suits a sad story? Let me hear a few.", uses: "It lists voices, with a link to hear each one." },
  { ask: "Direct this line so it starts warm and ends cold.", uses: "It gives you the directed line, and a page where you can hear it." },
  { ask: "My grandmother can’t hear this video. What can we do?", uses: "It gives you a link that opens the right tool with your request filled in." },
];
const files = [
  ["/.well-known/agent-skills/index.json", "The skills, with a fingerprint of each"],
  ["/.well-known/mcp/server-card.json", "What the connector is, and where"],
  ["/.well-known/ai-catalog.json", "One list of both"],
  ["/llms.txt", "A short guide to this site for language models"],
];

export default function Page() {
  return (
    <Shell here="agents">
      <div className="agents">
        <header className="agents-top">
          <h1>Let your agent use <img className="chip" src="/icon.svg" alt="" width={64} height={64} /> Prabhav</h1>
          <Names />
          <ul className="branches" aria-label="What it can do for you">{([["caption", "Check your captions"], ["sound", "Find the right voice"], ["mic", "Direct how a line is said"]] as const).map(([icon, what]) => <li key={what}><span><Icon name={icon} /></span>{what}</li>)}</ul>
          <AgentsShow />
        </header>

        <section aria-labelledby="connect-title">
          <h2 id="connect-title">Connect it</h2>
          <Clients list={clients} />
          <Owners />
        </section>

        <section aria-labelledby="ask-title">
          <h2 id="ask-title">Then ask for something</h2>
          <Bento list={asks} />
        </section>

        <section aria-labelledby="tools-title">
          <h2 id="tools-title">What it can do here</h2>
          <dl className="agent-tools">{listed.map((t) => <div key={t.name}><dt>{t.title}<code>{t.name}</code></dt><dd>{t.description.split(/(?<=\.) /)[0]}{t.annotations.openWorldHint && " It shares a small daily allowance with every connected agent."}</dd></div>)}</dl>
          <p className="aside">Your agent works with text. A video never goes through it: you open the link it gives you and add the video here, where it stays on your device.</p>
        </section>

        <section aria-labelledby="skills-title">
          <h2 id="skills-title">Teach it what we learned</h2>
          <p className="lead">{skills().length} skills on Indian voices, emotion, dialogue, captions, dubbing and access. They work in any agent that supports the open Agent Skills format, with or without the connector.</p>
          <Copy text={`npx skills add ${repo}`} what="the command" />
          <p><Link className="button light" href="/skills">Read the skills</Link></p>
        </section>

        <section aria-labelledby="found-title">
          <h2 id="found-title">How agents find it on their own</h2>
          <p className="lead">These files let an agent discover Prabhav from its address alone. Most follow drafts that may still change, so not every agent looks for them yet.</p>
          <ul className="wells">{files.map(([path, what]) => <li key={path}><a href={path}>{path}</a><span>{what}</span></li>)}</ul>
        </section>
      </div>
    </Shell>
  );
}
