"use client";
import { useEffect } from "react";

/** The landing page's only behaviour: header hairline after scrolling, reveal-once on scroll for what is below the fold,
 *  and the phone call-to-action bar (hidden while a call-to-action button or the footer is on screen). No loops. */
export default function Effects() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp");
    if (!root) return;
    const header = root.querySelector<HTMLElement>(".lp-header");
    const onScroll = () => header?.classList.toggle("is-scrolled", scrollY > 4);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });

    const cleanups: (() => void)[] = [() => removeEventListener("scroll", onScroll)];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove("lp-hide"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
      root.querySelectorAll<HTMLElement>(".lp-reveal").forEach((el) => {
        if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("lp-hide"); io.observe(el); }
      });
      cleanups.push(() => io.disconnect());
    }

    const bar = root.querySelector<HTMLElement>(".lp-sticky");
    const watch = [...root.querySelectorAll("[data-cta]"), root.querySelector(".lp-footer")].filter(Boolean) as Element[];
    if (bar && watch.length) {
      const seen = new Set<Element>();
      const io2 = new IntersectionObserver((es) => {
        es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        bar.classList.toggle("is-on", seen.size === 0);
      });
      watch.forEach((el) => io2.observe(el));
      cleanups.push(() => io2.disconnect());
    }
    return () => cleanups.forEach((f) => f());
  }, []);
  return null;
}
