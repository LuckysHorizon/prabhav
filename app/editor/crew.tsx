"use client";

import gsap from "gsap";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { flushSync } from "react-dom";
import type { Step } from "../../lib/agent.ts";
import * as e from "../../lib/editor.ts";
import { Icon, type IconName } from "../studio/icons.tsx";
import type { Boxes } from "./engine.ts";
import "./crew.css";

export type Role = "cut" | "caption" | "voice" | "look";
export const roles: Role[] = ["cut", "caption", "voice", "look"];
export const crew: Record<Role, { name: string; icon: IconName; kind: e.Track }> = {
  cut: { name: "Cutter", icon: "split", kind: "clip" }, caption: { name: "Captioner", icon: "caption", kind: "caption" },
  voice: { name: "Voice artist", icon: "mic", kind: "voice" }, look: { name: "Stylist", icon: "look", kind: "clip" },
};
export const roleOf = (step: Step["do"]): Role => step === "captions" || step === "title" ? "caption" : step === "voice" || step === "direct" || step === "narrate" ? "voice" : step === "look" || step === "set" || step === "place" || step === "shape" ? "look" : "cut";

export type CrewHandle = {
  /** Everyone comes out and looks over the timeline. */ gather: (from?: Element | null) => void;
  /** Only these stay. */ cast: (who: Role[]) => void;
  /** One starts on something that takes a while. */ begin: (who: Role, doing: string) => void;
  /** Makes a change, with the ones it belongs to seen making it. */ change: (next: e.Project, commit: () => void) => Promise<void>;
  /** They finish what they're showing, then go. */ leave: (to?: Element | null) => void;
  /** Once everything has been shown and they have gone. */ gone: () => Promise<unknown>;
};
type Props = { ref: Ref<CrewHandle>; project: () => e.Project; boxes: () => Boxes; onShow: (at: number) => void };
type Rect = { left: number; top: number; width: number; height: number };

/** What a change takes out of the video, in the old timeline's seconds. */
export function lost(before: e.Project, after: e.Project): { from: number; to: number }[] {
  const starts = e.starts(before.clips);
  return before.clips.flatMap((c, i) => {
    let left = [{ from: c.from, to: c.to }];
    for (const k of after.clips) if (k.media === c.media) left = left.flatMap((r) => k.to <= r.from || k.from >= r.to ? [r] : [{ from: r.from, to: k.from }, { from: k.to, to: r.to }].filter((x) => x.to - x.from > 0.04));
    return left.map((r) => ({ from: starts[i] + (r.from - c.from) / c.speed, to: starts[i] + (r.to - c.from) / c.speed }));
  });
}
/** Where each clip's first moment used to be. */
function stood(before: e.Project, clip: e.Clip): number | undefined {
  const starts = e.starts(before.clips), i = before.clips.findIndex((c) => c.media === clip.media && clip.from >= c.from - 0.01 && clip.from < c.to);
  return i < 0 ? undefined : starts[i] + (clip.from - before.clips[i].from) / before.clips[i].speed;
}
const small = () => matchMedia("(max-width: 62rem)").matches;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** An animation can stop when its page is hidden. The edit never waits for one longer than this. */
const played = (line: gsap.core.Timeline) => Promise.race([new Promise<void>((done) => { line.eventCallback("onComplete", () => done()); }), wait(line.duration() * 1000 + 500)]);

/** The agents, seen as cursors that move over the timeline and the picture as each change is made. It is only a picture of the work: the agent's list says the same in words. */
export function Crew({ ref, project, boxes, onShow }: Props) {
  const box = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null);
  const out = useRef(new Set<Role>()), showing = useRef<Promise<unknown>>(Promise.resolve()), turn = useRef(0);

  useEffect(() => { const el = box.current!; return () => { turn.current++; gsap.killTweensOf(el.querySelectorAll("*")); }; }, []);

  useImperativeHandle(ref, () => {
    const root = () => box.current!.parentElement!, still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hand = (who: Role) => box.current!.querySelector<HTMLElement>(`.ed-hand[data-by="${who}"]`)!;
    const rect = (el: Element | null | undefined): Rect | null => { if (!el) return null; const r = el.getBoundingClientRect(), o = box.current!.getBoundingClientRect(); return r.width && r.height ? { left: r.left - o.left, top: r.top - o.top, width: r.width, height: r.height } : null; };
    const one = (selector: string) => rect(root().querySelector(selector));
    const say = (who: Role, doing: string) => { hand(who).querySelector("small")!.textContent = doing; hand(who).dataset.doing = doing ? "yes" : ""; };
    /** The part of the timeline that can be seen, past the track names. */
    const view = () => { const r = one(".ed-scroll"), names = one(".ed-heads"); return r && { left: r.left + (names?.width ?? 0), right: r.left + r.width, top: r.top + 28, bottom: r.top + r.height }; };
    const at = (x: number, y: number) => { const r = box.current!.getBoundingClientRect(); return { x: Math.min(r.width - (small() ? 118 : 40), Math.max(4, x)), y: Math.min(r.height - 34, Math.max(4, y)) }; };
    const screen = () => one(".ed-canvas") ?? one(".ed-screen")!;

    /** Somewhere this one would be working. */
    function spot(who: Role) {
      const pick = gsap.utils.random, v = view(), row = one(`.ed-row[data-kind="${crew[who].kind}"]`), c = screen();
      if (v && row && who !== "look" && (who !== "caption" || Math.random() < 0.55)) return at(pick(v.left + 20, Math.min(v.right - 120, Math.max(v.left + 60, row.left + row.width - 60))), Math.min(v.bottom - 14, Math.max(v.top, row.top + row.height * pick(0.3, 0.8))));
      return at(c.left + c.width * pick(0.12, 0.8), c.top + c.height * (who === "caption" ? pick(0.66, 0.84) : pick(0.14, 0.82)));
    }
    function go(who: Role, to: { x: number; y: number }, quick = 0) {
      const el = hand(who), far = Math.hypot(to.x - Number(gsap.getProperty(el, "x")), to.y - Number(gsap.getProperty(el, "y"))), time = quick || Math.min(1.05, 0.32 + far / 900);
      gsap.killTweensOf(el, "x,y");
      gsap.to(el.querySelector("span"), { rotation: gsap.utils.clamp(-9, 9, (to.x - Number(gsap.getProperty(el, "x"))) / 40), duration: time / 2, yoyo: true, repeat: 1, ease: "sine.inOut", overwrite: true });
      gsap.to(el, { x: to.x, duration: time, ease: "power3.inOut" });
      return gsap.to(el, { y: to.y, duration: time, ease: "power2.inOut" });
    }
    const tap = (who: Role) => gsap.fromTo(hand(who).querySelector("i"), { scale: 0.2, opacity: 0.9 }, { scale: 1.5, opacity: 0, duration: 0.5, ease: "power2.out", overwrite: true });
    const rest = () => { root().querySelectorAll(".ed-row[data-busy]").forEach((r) => r.removeAttribute("data-busy")); };
    function roam(who: Role, mine: number, pace: number) {
      if (turn.current !== mine || !out.current.has(who)) return;
      go(who, spot(who)).eventCallback("onComplete", () => { if (pace < 0.6) tap(who); gsap.delayedCall(gsap.utils.random(pace, pace * 2.2), () => { if (hand(who).dataset.on === String(mine)) roam(who, mine, pace); }); });
    }
    const start = (who: Role, pace: number) => { hand(who).dataset.on = String(turn.current); roam(who, turn.current, pace); };
    const halt = (who: Role) => { hand(who).dataset.on = ""; gsap.killTweensOf(hand(who), "x,y"); };
    const add = (name: string, r: Rect, who: Role) => { const el = document.createElement("div"); el.className = name; el.dataset.by = who; Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); marks.current!.append(el); return el; };
    function come(who: Role, from?: Rect | null, late = 0) {
      if (out.current.has(who)) return;
      out.current.add(who);
      const s = from ?? one(".ed-agent form") ?? one(".ed-dock") ?? screen(), el = hand(who);
      gsap.killTweensOf(el);
      gsap.set(el, { ...at(s.left + s.width / 2, s.top + s.height / 2), scale: 0.6, opacity: 0 });
      gsap.to(el, { scale: 1, opacity: 1, duration: 0.3, delay: late, ease: "power2.out" });
    }
    function off(who: Role, to?: Rect | null) {
      if (!out.current.delete(who)) return;
      halt(who);
      const s = to ?? one(".ed-agent form") ?? one(".ed-dock"), el = hand(who);
      if (s) go(who, at(s.left + s.width / 2, s.top + s.height / 2), 0.55);
      gsap.to(el, { opacity: 0, scale: 0.6, duration: 0.28, delay: 0.3, ease: "power2.in", overwrite: "auto" });
    }

    /** Marks what's going, clears it away, and lets go. */
    async function cut(gone: { from: number; to: number }[]) {
      const v = view(), row = one('.ed-row[data-kind="clip"]'), field = one(".ed-field"), zoom = Number(root().dataset.zoom);
      if (!v || !row || !field) return;
      come("cut"); halt("cut"); say("cut", gone.length > 1 ? `Cutting ${gone.length} parts` : "Cutting");
      const seen = gone.map((g) => { const left = Math.max(v.left, field.left + g.from * zoom), right = Math.min(v.right, field.left + g.to * zoom); return { left, top: row.top, width: right - left, height: row.height }; }).filter((r) => r.width > 1).slice(0, 24);
      if (!seen.length) return;
      const pieces = seen.map((r) => add("ed-gone", r, "cut")), line = gsap.timeline(), each = Math.min(0.24, 1 / seen.length), hands = hand("cut");
      line.to(hands, { ...at(seen[0].left, row.top + row.height * 0.5), duration: 0.35, ease: "power3.inOut" });
      pieces.forEach((p, i) => { const when = 0.33 + i * each; line.fromTo(p, { scaleX: 0 }, { scaleX: 1, duration: each + 0.06, ease: "power2.out" }, when).to(hands, { ...at(seen[i].left + seen[i].width, row.top + row.height * 0.5), duration: each, ease: "none" }, when); });
      line.to(pieces, { opacity: 0, scaleY: 0.2, duration: 0.2, ease: "power2.in" }, "+=0.12");
      await played(line);
      pieces.forEach((p) => p.remove());
    }
    /** New things arrive on the timeline, one after another, where the cursor is. */
    function land(who: Role, items: HTMLElement[]) {
      const v = view(), seen = items.filter((i) => { const r = rect(i); return v && r && r.left < v.right && r.left + r.width > v.left; }).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).slice(0, 60);
      come(who); halt(who);
      if (!seen.length) return Promise.resolve();
      const each = Math.min(0.2, 1.7 / seen.length), line = gsap.timeline(), el = hand(who);
      seen.forEach((item, i) => {
        const r = rect(item)!, when = 0.3 + i * each;
        item.dataset.fresh = who;
        gsap.set(item, { opacity: 0 });
        if (i % Math.ceil(seen.length / 12) === 0) line.to(el, { ...at(Math.min(v!.right - 60, r.left + Math.min(r.width * 0.7, 90)), r.top + r.height * 0.55), duration: Math.min(0.3, each * Math.ceil(seen.length / 12)), ease: "power2.out", overwrite: "auto" }, Math.max(0, when - 0.16));
        line.fromTo(item, { opacity: 0, y: -14, scale: 0.86 }, { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "back.out(1.6)", clearProps: "opacity,transform" }, when);
      });
      return played(line).then(() => { gsap.set(seen, { clearProps: "opacity,transform" }); setTimeout(() => seen.forEach((i) => delete i.dataset.fresh), 700); });
    }
    /** Draws a frame around new words on the picture. */
    async function frame(id: string) {
      await wait(420);
      const b = boxes()[id], c = one(".ed-canvas"), [w, h] = e.sizes[project().shape];
      if (!b || !c) return;
      const r = { left: c.left + (b.x / w) * c.width - 6, top: c.top + (b.y / h) * c.height - 4, width: (b.width / w) * c.width + 12, height: (b.height / h) * c.height + 8 }, el = add("ed-frame", r, "caption");
      el.innerHTML = "<b></b><b></b><b></b><b></b>";
      const line = gsap.timeline().to(hand("caption"), { ...at(r.left, r.top), duration: 0.4, ease: "power3.inOut", overwrite: "auto" }).fromTo(el, { scaleX: 0, scaleY: 0, opacity: 1 }, { scaleX: 1, scaleY: 1, duration: 0.5, ease: "power2.inOut" }).to(hand("caption"), { ...at(r.left + r.width, r.top + r.height), duration: 0.5, ease: "power2.inOut" }, "<").to(el, { opacity: 0, duration: 0.3 }, "+=0.75");
      await played(line);
      el.remove();
    }
    /** The old picture is wiped away from the new one. */
    async function wipe(old: HTMLCanvasElement) {
      const c = one(".ed-canvas");
      if (!c) return;
      const holder = add("ed-was", c, "look"), edge = add("ed-edge", { ...c, width: 2 }, "look");
      holder.append(old);
      await wait(380);
      come("look"); halt("look"); say("look", "Changing the look");
      const line = gsap.timeline({ defaults: { duration: 1.05, ease: "power2.inOut" } }).to(hand("look"), { ...at(c.left, c.top + c.height * 0.42), duration: 0.4, overwrite: "auto" }).fromTo(edge, { opacity: 0 }, { opacity: 1, duration: 0.15 }, "<0.25")
        .fromTo(holder, { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 100%)" }).to([edge], { x: c.width }, "<").to(hand("look"), { x: at(c.left + c.width, 0).x }, "<").to(edge, { opacity: 0, duration: 0.2 });
      await played(line);
      holder.remove(); edge.remove();
    }

    /** Everything a change brought in, shown arriving. */
    function reveal(before: e.Project, cutting: boolean, old: HTMLCanvasElement | null) {
      rest();
      const now = project(), zoom = Number(root().dataset.zoom), item = (id: string) => root().querySelector<HTMLElement>(`.ed-item[data-id="${CSS.escape(id)}"]`), had = new Set([...before.texts, ...before.sounds, ...before.layers].map((x) => x.id));
      const words = now.texts.filter((t) => !had.has(t.id)), voices = now.sounds.filter((s) => !had.has(s.id)), found = (list: { id: string }[]) => list.map((x) => item(x.id)).filter((x) => x !== null);
      const all: Promise<unknown>[] = [];
      if (cutting) {
        const starts = e.starts(now.clips);
        now.clips.forEach((c, i) => { const was = stood(before, c), el = item(c.id); if (el && was !== undefined && Math.abs(was - starts[i]) > 0.02) gsap.fromTo(el, { x: (was - starts[i]) * zoom }, { x: 0, duration: 0.6, ease: "power3.inOut", clearProps: "transform" }); });
        say("cut", "Done");
        start("cut", 1.4);
        all.push(wait(600));
    }
      if (voices.length) { say("voice", `Placing ${voices.length} line${voices.length > 1 ? "s" : ""}`); all.push(land("voice", found(voices)).then(() => { say("voice", "Done"); start("voice", 1.4); })); }
      if (words.length) {
        const first = words.reduce((a, b) => b.start < a.start ? b : a);
        onShow(first.start + Math.min(0.5, first.length / 2));
        come("caption");
        say("caption", words.length > 1 ? `Adding ${words.length} captions` : "Adding words");
        all.push(land("caption", found(words)).then(() => frame(first.id)).then(() => { say("caption", "Done"); start("caption", 1.4); }));
    }
      if (old) all.push(wipe(old).then(() => { say("look", "Done"); start("look", 1.4); }));
      showing.current = Promise.race([Promise.all(all).catch(console.error), wait(6000)]);
    }

    /** The picture of the work must never stop the work. */
    const safe = <A extends unknown[]>(show: (...a: A) => void) => (...a: A) => { if (still()) return; try { show(...a); } catch (error) { console.error(error); } };
    return {
      gather: safe((from?: Element | null) => {
        turn.current++;
        rest();
        const s = rect(from);
        roles.forEach((who, i) => { come(who, s, i * 0.07); say(who, ""); setTimeout(() => { if (out.current.has(who) && !hand(who).dataset.on) start(who, 0.7); }, 160 + i * 90); });
      }),
      cast: safe((who: Role[]) => {
        roles.forEach((r) => { if (who.includes(r)) { come(r); say(r, "Next"); } else off(r); });
      }),
      begin: safe((who: Role, doing: string) => {
        rest();
        come(who);
        say(who, doing);
        root().querySelectorAll<HTMLElement>(`.ed-row[data-kind="${crew[who].kind}"]`).forEach((r) => { r.dataset.busy = who; });
        start(who, 0.25);
      }),
      async change(next, commit) {
        const before = project();
        if (next === before) return;
        if (still()) { commit(); return; }
        // What was still being shown is finished first, so two changes are never mixed.
        await showing.current;
        const gone = lost(before, next), styled = before.look !== next.look || before.letters !== next.letters || before.font !== next.font || (["grade", "motion", "join", "whole", "speed"] as const).some((k) => next.clips.some((c) => { const was = before.clips.find((b) => b.id === c.id); return was && was[k] !== c[k]; }));
        let old: HTMLCanvasElement | null = null;
        const live = root().querySelector<HTMLCanvasElement>(".ed-canvas canvas");
        if (styled && before.shape === next.shape && live?.width) { old = document.createElement("canvas"); old.width = live.width; old.height = live.height; old.getContext("2d")!.drawImage(live, 0, 0); }
        if (gone.length) await cut(gone).catch(console.error);
        // Drawn at once, so new things can be held back before they are ever seen.
        flushSync(commit);
        try { reveal(before, gone.length > 0, old); } catch (error) { console.error(error); }
      },
      leave: safe((to?: Element | null) => {
        const mine = ++turn.current;
        rest();
        showing.current.then(() => wait(250)).then(() => { if (turn.current === mine) { const s = rect(to); roles.forEach((r) => off(r, s)); marks.current?.replaceChildren(); } });
      }),
      // Leaving takes a moment after the last thing shown. Even with nothing to show, the result gets a look first.
      gone: () => Promise.all([showing.current.then(() => wait(850)), wait(1600)]),
    };
  }, [boxes, onShow, project]);

  return (
    <div className="ed-crew" ref={box} aria-hidden="true">
      <div ref={marks} />
      {roles.map((who) => (
        <div key={who} className="ed-hand" data-by={who}>
          <i /><svg viewBox="0 0 20 22"><path d="M2 1.5 18 9.2l-7 2.1-3.4 7.2Z" /></svg>
          <span><Icon name={crew[who].icon} /><b>{crew[who].name}</b><small /></span>
        </div>
      ))}
    </div>
  );
}
/** One of the crew, small, for the agent's list. */
export const Badge = ({ who }: { who: Role }) => <span className="ed-badge" data-by={who} aria-hidden="true"><Icon name={crew[who].icon} /></span>;
