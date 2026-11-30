"use client";

import { useEffect, useState } from "react";

type LenisInstance = {
  raf(time: number): void;
  scrollTo(target: string | HTMLElement, opts?: { offset?: number }): void;
  on(event: "scroll", cb: (e: { progress: number }) => void): void;
  destroy(): void;
};

/**
 * Initializes Lenis smooth scrolling when prefers-reduced-motion is false,
 * handles anchor links with navbar offset, and updates `--scroll-progress`
 * for GPU-only scroll animations without React re-renders.
 */
export function useLenis() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let lenis: LenisInstance | null = null;
    let raf = 0;

    const handleAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>(
        'a[href^="#"]'
      );
      if (!anchor || !lenis) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const target = document.querySelector<HTMLElement>(hash);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -72 });
    };

    import("@studio-freight/lenis")
      .then(({ default: Lenis }) => {
        const instance = new Lenis({
          lerp: 0.09,
          smoothWheel: true,
          wheelMultiplier: 0.95,
        }) as unknown as LenisInstance;
        lenis = instance;

        instance.on("scroll", ({ progress }) => {
          document.documentElement.style.setProperty(
            "--scroll-progress",
            String(Math.min(1, Math.max(0, progress)))
          );
        });

        document.addEventListener("click", handleAnchorClick);

        function loop(time: number) {
          instance.raf(time);
          raf = requestAnimationFrame(loop);
        }
        raf = requestAnimationFrame(loop);
        setReady(true);
      })
      .catch(() => {
        // Lenis unavailable; native scroll works normally
      });

    return () => {
      document.removeEventListener("click", handleAnchorClick);
      cancelAnimationFrame(raf);
      lenis?.destroy();
    };
  }, []);

  return ready;
}
