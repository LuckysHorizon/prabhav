"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import * as e from "../../lib/editor.ts";
import { coverTimes, wordsOf } from "../../lib/first.ts";
import { pasted } from "../../lib/post.ts";
import type { Heard } from "../../lib/revoice.ts";
import { filmOf, type Library } from "../editor/engine.ts";
import { heardOf } from "../editor/jobs.ts";
import { SaveLink, useSaved } from "../editor/tick.tsx";
import { Icon } from "../studio/icons.tsx";
import { shoot } from "../studio/film.ts";
import { explain } from "../studio/stream.ts";
import { askPost, coverOf, spokenNow, type Work } from "./jobs.ts";

type Cover = { at: number; url: string };

/** Everything to post with, on one page: the video, a cover, a title, and the words to go under it. */
export function Ready({ work, library, heading, onBack, onSaved, onEdit, onPost }: { work: Work; library: Library; heading: RefObject<HTMLHeadingElement | null>; onBack: () => void; onSaved: () => void; onEdit: () => void; onPost: (posts: Partial<Record<Heard, NonNullable<Work["posts"][Heard]>>>) => void }) {
  const now = spokenNow(work), post = work.posts[now], ai = work.project.sounds.some((s) => s.ai && s.volume > 0) && !work.project.off?.voice;
  const [part, setPart] = useState(0), [video, setVideo] = useState<{ url: string; file: File } | null>(null), [problem, setProblem] = useState(""), [tries, setTries] = useState(0);
  const [covers, setCovers] = useState<Cover[]>([]), [cover, setCover] = useState<{ at: number; url: string; file: File } | null>(null), [at, setAt] = useState<number | null>(null);
  const [title, setTitle] = useState(post?.titles[0] ?? ""), [text, setText] = useState(post ? pasted(post.text, post.tags) : ""), [writing, setWriting] = useState(false), [trouble, setTrouble] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), [copied, mark] = useSaved(), [copiedTitle, markTitle] = useSaved(), [shared, setShared] = useState("");
  const name = work.project.name.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 60) || "My video";

  // The video starts saving as soon as this page opens, so it's usually done by the time the words have been read.
  useEffect(() => {
    const mine = new AbortController();
    let urls: string[] = [], url = "";
    setVideo(null); setProblem(""); setPart(0);
    (async () => {
      try {
        const small: Cover[] = [];
        for (const t of coverTimes(work.project)) { const u = URL.createObjectURL(await coverOf(work, library, t, true)); urls.push(u); if (mine.signal.aborted) return; small.push({ at: t, url: u }); setCovers([...small]); }
        setAt((was) => was ?? small[1]?.at ?? 0);
        const film = await filmOf(work.project, library), c = canvas.current!;
        if (mine.signal.aborted) return;
        c.width = film.width; c.height = film.height;
        const { blob, kind } = await shoot(film, c, setPart, mine.signal);
        url = URL.createObjectURL(blob);
        setVideo({ url, file: new File([blob], `${name}.${kind}`, { type: blob.type }) });
      } catch (error) { if (!mine.signal.aborted) { console.error(error); setProblem(explain(error)); } }
    })();
    return () => { mine.abort(); urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; if (url) URL.revokeObjectURL(url); };
  }, [work.project, library, tries]); // eslint-disable-line react-hooks/exhaustive-deps

  // The full-size cover is drawn after the video, so the two don't fight over the same frames.
  const done = Boolean(video);
  useEffect(() => {
    if (at === null || !done) return;
    let gone = false, url = "";
    coverOf(work, library, at, false).then((blob) => { if (gone) return; url = URL.createObjectURL(blob); setCover({ at, url, file: new File([blob], `${name} cover.jpg`, { type: "image/jpeg" }) }); }).catch((error) => console.error(error));
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [at, done]); // eslint-disable-line react-hooks/exhaustive-deps

  async function write() {
    setWriting(true); setTrouble("");
    try { const made = await askPost(wordsOf(work.project, heardOf(work.ears)), work.told, now, AbortSignal.timeout(60_000)); onPost({ ...work.posts, [now]: made } as never); setTitle(made.titles[0] ?? ""); setText(pasted(made.text, made.tags)); }
    catch (error) { console.error(error); setTrouble(explain(error).replace(/^Rate limit hit\. /, "")); } finally { setWriting(false); }
  }
  const copy = async (what: string, tell: () => void) => { try { await navigator.clipboard.writeText(what); tell(); return true; } catch { setTrouble("Copying isn’t allowed here. Select the words and copy them."); return false; } };
  const canShare = Boolean(video && typeof navigator !== "undefined" && navigator.canShare?.({ files: [video.file] }));
  async function share() {
    // Many apps take the video and leave the words behind, so the words are also ready to paste.
    const words = text.trim() ? navigator.clipboard?.writeText(text).then(() => true, () => false) : undefined;
    try { await navigator.share({ files: [video!.file], ...title.trim() ? { title: title.trim() } : {} }); onSaved(); }
    catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setProblem("Sharing didn’t open. Download the video and post it from there."); }
    if (await words) setShared("Your post is copied too. Paste it where you post.");
  }
  const shape = work.project.shape;
  return (
    <div className="mk-ready">
      <header>
        <button type="button" className="tool" onClick={onBack}><Icon name="before" />Back to changes</button>
        <h1 ref={heading} tabIndex={-1}>{video ? "Ready to post" : "Getting it ready"}</h1>
      </header>
      <div className="mk-film" data-shape={shape}>
        <canvas ref={canvas} hidden={done || Boolean(problem)} aria-hidden="true" />
        {video && <video src={video.url} poster={cover?.url} controls playsInline aria-label="Your finished video" />}
        {!video && !problem && <><progress max={1} value={part} aria-label="Saving your video" /><p className="aside">Keep this page open while it saves.</p></>}
        {video && <div className="mk-post">
          {canShare && <button type="button" className="button mk-big" onClick={share}>Share</button>}
          <SaveLink className={canShare ? "button light" : "button mk-big"} href={video.url} file={video.file.name}>Download</SaveLink>
        </div>}
        {shared && <p className="aside" role="status">{shared}</p>}
        {problem && <><p className="problem" role="alert">{problem}</p><button type="button" className="tool" onClick={() => setTries((n) => n + 1)}>Try again</button></>}
        {ai && <p className="aside">It has an AI voice. When you post, turn on the app&rsquo;s label for AI content.</p>}
      </div>
      <div className="mk-pack">
        <section aria-labelledby="mk-cover">
          <h2 id="mk-cover">Cover</h2>
          <div className="mk-covers" role="radiogroup" aria-labelledby="mk-cover">
            {covers.map((c, i) => <label key={c.at}><input type="radio" name="mk-cover" checked={at === c.at} onChange={() => setAt(c.at)} /><img src={c.url} alt={`Cover ${i + 1}, ${e.timecode(c.at).slice(3, 8)} into the video`} /></label>)}
          </div>
          {cover && <SaveLink className="tool" href={cover.url} file={cover.file.name}>Download the cover</SaveLink>}
        </section>
        <section aria-labelledby="mk-title">
          <h2 id="mk-title">Title</h2>
          {post?.titles.map((t) => <label key={t} className="mk-choice"><input type="radio" name="mk-title" checked={title === t} onChange={() => setTitle(t)} /><span dir="auto">{t}</span></label>)}
          <label className="field"><span className="hidden">Your title</span><input type="text" dir="auto" maxLength={100} value={title} placeholder="Write a title" onChange={(event) => setTitle(event.target.value)} /></label>
          <button type="button" className="tool" disabled={!title.trim()} onClick={() => copy(title, markTitle)}>{copiedTitle ? <><Icon name="done" />Copied</> : <><Icon name="copy" />Copy the title</>}</button>
        </section>
        <section aria-labelledby="mk-text">
          <h2 id="mk-text">Post</h2>
          <label className="field"><span className="hidden">Words to post with the video</span><textarea rows={4} dir="auto" maxLength={2000} value={text} placeholder="Say something about it" onChange={(event) => setText(event.target.value)} /></label>
          <div className="controls"><button type="button" className="button light" disabled={!text.trim()} onClick={() => copy(text, mark)}>{copied ? <><Icon name="done" />Copied</> : <><Icon name="copy" />Copy the post</>}</button>
            <button type="button" className="tool" disabled={writing} onClick={write}>{writing ? "Writing…" : post ? "Write it again" : "Write it for me"}</button></div>
          {trouble && <p className="problem" role="alert">{trouble}</p>}
          <p className="aside">Written from what&rsquo;s said in your video. Read it before you post.</p>
        </section>
        <div className="mk-more"><button type="button" className="tool" onClick={onEdit}>Open in the full editor</button></div>
      </div>
    </div>
  );
}
