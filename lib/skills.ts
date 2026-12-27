import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/**
 * The skills library: folders in skills/, in the open Agent Skills format (agentskills.io).
 * The site, the connector and GitHub all serve the same files.
 */
export const site = "https://prabhav-studio.vercel.app", repo = "LuckysHorizon/prabhav";
export const groups = ["Start here", "Performing a voice", "Writing", "Video and sound", "Access", "Agents and cost"] as const;
export type Skill = { name: string; description: string; group: string; body: string; files: { path: string; text: string }[] };

const folder = join(process.cwd(), "skills");
// Windows may check files out with its own line endings. The published ones are always the same.
const load = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

export function parse(text: string) {
  const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
  const field = (name: string) => (new RegExp(`^ *${name}: *(?:>-\\n)?([\\s\\S]*?)(?=\\n *[a-z-]+: |\\n[a-z]+:|$(?![\\s\\S]))`, "m").exec(head)?.[1] ?? "").replace(/\s+/g, " ").trim().replace(/^"|"$/g, "");
  return { name: field("name"), description: field("description"), group: field("group"), body: body.trim() };
}

let kept: Skill[] | undefined;
export function skills(): Skill[] {
  return kept ??= readdirSync(folder, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
    const at = join(folder, d.name), text = load(join(at, "SKILL.md"));
    const more = readdirSync(at, { withFileTypes: true }).filter((f) => f.isDirectory()).flatMap((sub) => readdirSync(join(at, sub.name)).sort().map((f) => ({ path: `${sub.name}/${f}`, text: load(join(at, sub.name, f)) })));
    return { ...parse(text), files: [{ path: "SKILL.md", text }, ...more] };
  }).sort((a, b) => groups.indexOf(a.group as never) - groups.indexOf(b.group as never) || a.name.localeCompare(b.name));
}

/** A tar file, gzipped. Skills with more than one file are handed out this way. */
function pack(files: Skill["files"]): Buffer {
  const parts = files.flatMap(({ path, text }) => {
    const data = Buffer.from(text), head = Buffer.alloc(512);
    const put = (at: number, value: string) => head.write(value, at, "ascii");
    put(0, path); put(100, "0000644\0"); put(108, "0000000\0"); put(116, "0000000\0");
    put(124, `${data.length.toString(8).padStart(11, "0")}\0`); put(136, "00000000000\0"); put(148, "        "); put(156, "0"); put(257, "ustar\0"); put(263, "00");
    put(148, `${head.reduce((sum, b) => sum + b, 0).toString(8).padStart(6, "0")}\0 `);
    return [head, data, Buffer.alloc((512 - (data.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...parts, Buffer.alloc(1024)]));
}

export type Artifact = { path: string; type: "skill-md" | "archive"; data: Buffer };
/** What an agent downloads for one skill. */
export const artifact = (s: Skill): Artifact => s.files.length > 1
  ? { path: `${s.name}.tar.gz`, type: "archive", data: pack(s.files) }
  : { path: `${s.name}/SKILL.md`, type: "skill-md", data: Buffer.from(s.files[0].text) };

/** The list agents look for at /.well-known/agent-skills/index.json. The format is still a draft. */
export const index = () => ({
  $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
  skills: skills().map((s) => { const { path, type, data } = artifact(s); return { name: s.name, type, description: s.description, url: `/.well-known/agent-skills/${path}`, digest: `sha256:${createHash("sha256").update(data).digest("hex")}` }; }),
});

/** Skills that fit the words, best first. */
export function search(words: string, most = 6): Skill[] {
  const all = words.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 2);
  const marks = (s: Skill) => all.reduce((sum, w) => sum + (s.name.includes(w) ? 5 : 0) + (s.description.toLowerCase().includes(w) ? 2 : 0) + (s.body.toLowerCase().includes(w) ? 1 : 0), 0);
  return skills().map((s) => ({ s, n: marks(s) })).filter((x) => x.n > 1).sort((a, b) => b.n - a.n).slice(0, most).map((x) => x.s);
}
