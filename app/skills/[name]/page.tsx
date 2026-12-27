import type { Metadata } from "next";
import Link from "next/link";
import { artifact, repo, skills } from "../../../lib/skills.ts";
import { Copy } from "../../agents/copy.tsx";
import { gist } from "../../agents/shelf.ts";
import { Shell } from "../../studio/shell";
import { Markdown } from "../markdown.tsx";
import "../../agents/agents.css";

export const dynamicParams = false;
export const generateStaticParams = () => skills().map(({ name }) => ({ name }));
type Props = { params: Promise<{ name: string }> };
const find = async ({ params }: Props) => { const { name } = await params; return skills().find((s) => s.name === name)!; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const s = await find(props);
  return { title: `${s.name} | Prabhav skills`, description: gist(s.description) };
}

export default async function Page(props: Props) {
  const s = await find(props), source = `https://github.com/${repo}/blob/main/skills/${s.name}`;
  return (
    <Shell here="agents">
      <article className="agents skill">
        <p className="back"><Link href="/skills">All skills</Link></p>
        <div className="skill-text"><Markdown text={s.body} base={source} /></div>
        <footer>
          <h2>Use this skill</h2>
          <Copy text={`npx skills add ${repo} --skill ${s.name}`} what="the command" />
          <p><a href={`/.well-known/agent-skills/${artifact(s).path}`}>Download it</a> or <a href={`${source}/SKILL.md`}>see it on GitHub</a>.</p>
        </footer>
      </article>
    </Shell>
  );
}
