"use client";

import { useEffect, useState } from "react";

/**
 * Triggers Lenis smooth-scroll only when prefers-reduced-motion is false
 * and @studio-freight/lenis is installed. Never breaks keyboard / anchor nav.
 */
export function useLenis() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let lenis: { destroy(): void } | null = null;
    let raf: number;

    import("@studio-freight/lenis")
      .then(({ default: Lenis }) => {
        lenis = new Lenis({ duration: 1.1, easing: (t: number) => 1 - Math.pow(1 - t, 3) }) as unknown as { destroy(): void };
        function loop(time: number) {
          (lenis as unknown as { raf(t: number): void })?.raf(time);
          raf = requestAnimationFrame(loop);
        }
        raf = requestAnimationFrame(loop);
        setReady(true);
      })
      .catch(() => {
        // Lenis not available, plain scroll is fine
      });

    return () => {
      cancelAnimationFrame(raf);
      lenis?.destroy();
    };
  }, []);

  return ready;
}
