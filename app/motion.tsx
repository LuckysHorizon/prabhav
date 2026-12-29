"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const every = (selector: string, inside: ParentNode = document) => gsap.utils.toArray<HTMLElement>(inside.querySelectorAll(selector));

/**
 * The home page's movement. Everything is already in its finished place without it, and nothing here
 * runs for people who asked for less motion. Triggers are made in the order they stand on the page.
 */
export function Motion() {
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add({ calm: "(prefers-reduced-motion: reduce)", roomy: "(min-width: 56rem) and (min-height: 40rem)" , any: "all" }, (context) => {
      const { calm, roomy } = context.conditions as { calm: boolean; roomy: boolean };
      if (calm) return;

      // The valley falls behind the words as the page leaves it.
      // Not on phones, where the picture is masked and the address bar changes the height mid-scroll, which made it jump.
      if (matchMedia("(hover: hover) and (pointer: fine)").matches) gsap.to(".valley img", { yPercent: 9, ease: "none", scrollTrigger: { trigger: ".stage", start: "top top", end: "bottom top", scrub: true } });
      gsap.from(".film .screen", { scale: 0.93, ease: "none", scrollTrigger: { trigger: ".film .screen", start: "top 98%", end: "top 45%", scrub: true } });

      edit(roomy);

      every(".edits li").forEach((look, i) => gsap.fromTo(look, { y: [30, 90, 55][i] }, { y: [-10, -40, -25][i], ease: "none", scrollTrigger: roomy ? { trigger: ".edits ul", start: "top bottom", end: "bottom top", scrub: true } : undefined, duration: 0 }));

      // The conversation arrives a line at a time.
      const lines = every(".script li");
      gsap.set(lines, { opacity: 0, y: 14 });
      ScrollTrigger.batch(lines, { start: "top 88%", once: true, onEnter: (some) => gsap.to(some, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out", stagger: 0.14 }) });

      // The words that echo each other are underlined one after the other, as they'd be heard.
      every(".carry .spoken").forEach((line) => gsap.from(line.querySelectorAll("mark"), { textDecorationColor: "rgba(255,122,26,0)", duration: 0.35, stagger: 0.4, ease: "none", scrollTrigger: { trigger: line, start: "top 78%", once: true } }));
    });
  });
  return null;
}

/** The scroll is the playhead: the silences close up, the new voice comes in, then it plays with its captions. */
function edit(roomy: boolean) {
  const cut = document.querySelector<HTMLElement>(".cut");
  if (!cut) return;
  const row = (kind: string, what = "span") => every(`[data-kind="${kind}"] > ${what}`, cut);
  const time = cut.querySelector<HTMLElement>(".cut-time")!, asked = every("figcaption span", cut), shots = every(".cut-picture > div", cut), clips = row("video"), words = row("caption"), head = cut.querySelector(".cut-head");
  const away = (_: number, clip: HTMLElement) => (Number(clip.dataset.before) / 100) * time.offsetWidth;

  const line = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: roomy
      ? { trigger: cut, start: "center center", end: "+=1300", pin: true, scrub: 0.4, invalidateOnRefresh: true }
      : { trigger: cut, start: "top 72%", end: "bottom 52%", scrub: 0.4, invalidateOnRefresh: true },
  });
  line.set(shots.slice(1), { opacity: 0 }, 0).set(shots.map((s) => s.querySelector("b")), { opacity: 0 }, 0)
    .fromTo(head, { xPercent: -67 }, { xPercent: -67, duration: 0.01 }, 0)
    .fromTo(asked, { opacity: 0.55 }, { opacity: 1, duration: 0.25, stagger: 1.15 }, 0)
    .fromTo(row("video", "i"), { opacity: 1 }, { opacity: 0, duration: 0.3, stagger: 0.12 }, 0.3)
    .fromTo(clips, { x: away }, { x: 0, duration: 0.65, ease: "power2.inOut" }, 0.4)
    .fromTo(row("voice"), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.14, ease: "power2.out" }, 1.2)
    .fromTo(words, { opacity: 0 }, { opacity: 0, duration: 0.01 }, 0)
    .to(head, { xPercent: 0, duration: 2 }, 2.3);
  // Each clip starts when the playhead reaches it.
  [0, 13, 28, 49].forEach((at, i) => {
    const when = 2.3 + (at / 67) * 2;
    line.set(shots[i], { opacity: 1 }, when)
      .to(shots[i].querySelector("b"), { opacity: 1, duration: 0.06 }, when)
      .fromTo(shots[i].querySelector("img"), { scale: 1 }, { scale: 1.16, duration: 0.16, ease: "power2.out", immediateRender: false }, when)
      .fromTo(shots[i].querySelector("b"), { scale: 0.72 }, { scale: 1, duration: 0.14, ease: "power2.out" }, when)
      .to(words[i], { opacity: 1, duration: 0.08 }, when);
  });
  line.to({}, { duration: 0.35 });
}
