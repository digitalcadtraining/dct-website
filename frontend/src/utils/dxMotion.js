import { useEffect } from "react";

/* Adds scroll-reveal, a scroll progress bar and a tap ripple to any page that uses the
   existing course-page class names. No markup changes are needed. */
const REVEAL = [
  ".dct-course-hero-inner > div", ".dct-course-offer-card", ".dct-course-stat", ".dct-course-section-head",
  ".dct-course-center-head", ".dct-course-card", ".dct-course-trust-panel", ".dct-course-proof-card",
  ".dct-course-package-band", ".dct-course-syllabus-action", ".dct-course-roadmap", ".dct-course-project-card",
  ".dct-course-demo-head", ".dct-course-video-frame", ".dct-course-company", ".dct-course-faq-item",
].join(",");

export function useDxMotion(rootSelector = ".dct-course-page") {
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    const seen = new WeakSet();
    const run = () => {
      document.querySelectorAll(REVEAL).forEach((el, i) => {
        if (seen.has(el)) return;
        seen.add(el);
        el.classList.add("dx-rv");
        el.style.transitionDelay = `${(i % 4) * 70}ms`;
        io.observe(el);
      });
    };
    run();
    const root = document.querySelector(rootSelector) || document.body;
    const mo = new MutationObserver(run);
    mo.observe(root, { childList: true, subtree: true });

    const bar = document.createElement("i");
    bar.className = "dx-pbar-fixed";
    document.body.appendChild(bar);
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? window.scrollY / h : 0})`;
    };
    const ripple = (e) => {
      const r = document.createElement("i");
      r.className = "dx-ripple";
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      window.setTimeout(() => r.remove(), 800);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", ripple);
    onScroll();
    return () => {
      io.disconnect(); mo.disconnect(); bar.remove();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", ripple);
    };
  }, [rootSelector]);
}
