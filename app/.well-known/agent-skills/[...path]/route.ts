import { artifact, index, skills } from "../../../../lib/skills.ts";

export const dynamic = "force-static", dynamicParams = false;
const files = () => new Map<string, { data: Buffer; type: string }>([
  ["index.json", { data: Buffer.from(JSON.stringify(index(), null, 2)), type: "application/json" }],
  ...skills().map((s) => { const { path, type, data } = artifact(s); return [path, { data, type: type === "archive" ? "application/gzip" : "text/markdown; charset=utf-8" }] as const; }),
]);
export const generateStaticParams = () => [...files().keys()].map((path) => ({ path: path.split("/") }));

/** The skills, where agents look for them. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const found = files().get((await params).path.join("/"))!;
  return new Response(new Uint8Array(found.data), { headers: { "Content-Type": found.type, "Access-Control-Allow-Origin": "*" } });
}
