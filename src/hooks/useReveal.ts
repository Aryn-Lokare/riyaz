"use client";

import { useEffect, useRef } from "react";

/**
 * Adds / removes the "visible" class on elements with [data-reveal]
 * when they enter the viewport. Respects prefers-reduced-motion.
 */
export function useReveal(rootMargin = "-60px") {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const targets =
      ref.current?.querySelectorAll<HTMLElement>("[data-reveal]") ?? [];

    if (mq.matches) {
      targets.forEach((el) => el.classList.add("visible"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("visible");
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin, threshold: 0.05 }
    );

    targets.forEach((el) => {
      el.classList.add("reveal");
      io.observe(el);
    });

    return () => io.disconnect();
  }, [rootMargin]);

  return ref;
}
