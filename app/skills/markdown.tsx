import { Fragment, type ReactNode } from "react";

/** Shows our own skill files as a page. It knows only the Markdown they use, and anything else stays plain text. */
function inline(text: string, base: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)]+[^\s).,])/g).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) return <a key={i} href={/^https?:/.test(link[2]) ? link[2] : `${base}/${link[2]}`}>{link[1]}</a>;
    if (/^https?:/.test(part)) return <a key={i} href={part}>{part}</a>;
    if (/^`.+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const cells = (row: string) => row.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function Markdown({ text, base }: { text: string; base: string }) {
  const rows = text.split("\n"), out: ReactNode[] = [];
  for (let i = 0; i < rows.length;) {
    const row = rows[i], key = i, take = (fits: (r: string) => boolean) => { const from = i; while (i < rows.length && fits(rows[i])) i++; return rows.slice(from, i); };
    if (!row.trim()) { i++; continue; }
    if (row.startsWith("```")) { i++; const code = take((r) => !r.startsWith("```")); i++; out.push(<pre key={key} tabIndex={0}><code>{code.join("\n")}</code></pre>); continue; }
    const head = /^(#{1,3}) (.+)$/.exec(row);
    if (head) { i++; const Tag = (["h1", "h2", "h3"] as const)[head[1].length - 1]; out.push(<Tag key={key}>{inline(head[2], base)}</Tag>); continue; }
    if (row.startsWith("|")) {
      const [top, , ...rest] = take((r) => r.startsWith("|"));
      out.push(<div className="table" key={key} tabIndex={0} role="region" aria-label="Table"><table><thead><tr>{cells(top).map((c, n) => <th key={n} scope="col">{inline(c, base)}</th>)}</tr></thead><tbody>{rest.map((r, n) => <tr key={n}>{cells(r).map((c, m) => <td key={m}>{inline(c, base)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (row.startsWith("> ")) { out.push(<blockquote key={key}>{inline(take((r) => r.startsWith(">")).map((r) => r.replace(/^> ?/, "")).join(" "), base)}</blockquote>); continue; }
    if (/^(- |\d+\. )/.test(row)) {
      const Tag = row.startsWith("- ") ? "ul" : "ol", items = take((r) => /^(- |\d+\. )/.test(r));
      // "- [ ]" is something to check off. Here it is only read, so it needs no box that does nothing.
      const checks = items.every((r) => r.startsWith("- [ ] "));
      out.push(<Tag key={key} className={checks ? "checks" : undefined}>{items.map((r, n) => <li key={n}>{inline(r.replace(/^(- (\[ \] )?|\d+\. )/, ""), base)}</li>)}</Tag>);
      continue;
    }
    out.push(<p key={key}>{inline(take((r) => !!r.trim() && !/^(#|\||- |\d+\. |```|> )/.test(r)).join(" "), base)}</p>);
  }
  return <>{out}</>;
}
