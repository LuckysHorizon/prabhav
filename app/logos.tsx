/**
 * The agents people already use, with their makers' own logos, unchanged. They're in public/agents, from LobeHub's icons (MIT)
 * and Devicon (MIT). The messaging apps' are in public/apps, from gilbarbara/logos (CC0). Sarvam's is from its own site. Each logo belongs to its owner.
 */
export const agents = [
  { name: "Cowork", by: "Sarvam", logo: "/tools/token-factory.svg" },
  { name: "Claude", logo: "/agents/claude.svg" },
  { name: "Claude Code", logo: "/agents/claude-code.svg" },
  { name: "Codex", logo: "/agents/codex.svg" },
  { name: "Cursor", logo: "/agents/cursor.svg" },
  { name: "VS Code", logo: "/agents/vscode.svg" },
  { name: "Another agent", logo: "/agents/mcp.svg" },
];
/** Agents that read the open Agent Skills format, from the list at agentskills.io. */
export const readers = [
  ...agents.filter((a) => ["Claude Code", "Codex", "Cursor", "VS Code"].includes(a.name)),
  { name: "Gemini CLI", logo: "/agents/gemini-cli.svg" },
  { name: "GitHub Copilot", logo: "/agents/github-copilot.svg" },
  { name: "OpenCode", logo: "/agents/opencode.svg" },
  { name: "Goose", logo: "/agents/goose.svg" },
];
export const slug = (name: string) => name.toLowerCase().replace(/ /g, "-");
/** The name always stands beside it, so the picture stays silent. */
export const Logo = ({ src, size = 28 }: { src: string; size?: number }) => <img className="logo" src={src} alt="" width={size} height={size} loading="lazy" />;
export const Owners = () => <p className="owners">Names and logos belong to their owners. Showing them here doesn&rsquo;t mean they endorse Prabhav.</p>;

const sarvam = "/tools/token-factory.svg", tool = (name: string) => `/tools/${name}.svg`;
/** The logo of the Sarvam product each skill leans on most. */
export const skillLogos: Record<string, string> = {
  "use-prabhav": "/icon.svg",
  "choose-indian-voice": tool("voice"), "clone-voice-with-consent": tool("voice"), "direct-emotion": tool("voice"), "perform-telugu": tool("voice"), "revoice-video": tool("voice"),
  "write-for-the-ear": tool("bulbul"), "rank-with-prism": tool("prism"), "scan-script-pages": tool("document"), "write-film-dialogue": tool("sarvam-105b"),
  "caption-indian-languages": tool("saaras"), "dictate-clean-text": tool("saaras"), "find-short-moments": tool("saaras"), "time-spoken-words": tool("saaras"),
};
export const skillLogo = (name: string) => skillLogos[name] ?? sarvam;
