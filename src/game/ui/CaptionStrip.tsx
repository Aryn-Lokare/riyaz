"use client";

import type { DialogueTone, Speaker, SpeakerConfig } from "../dialogue/types";

type CaptionStripProps = {
  speaker: Speaker;
  speakerInfo: SpeakerConfig;
  text: string;
  tone?: DialogueTone;
  visible: boolean;
  onRepeat: () => void;
};

const AVATAR_BG: Record<Speaker, string> = {
  imran: "bg-blue-600",
  meena: "bg-rose-700",
  aarav: "bg-amber-600",
  rajesh: "bg-emerald-700",
  system: "bg-slate-600",
};

export function CaptionStrip({
  speaker,
  speakerInfo,
  text,
  tone = "calm",
  visible,
  onRepeat,
}: CaptionStripProps) {
  if (!visible || !text) return null;

  const toneBorder =
    tone === "urgent"
      ? "border-rose-500/80"
      : tone === "warning"
      ? "border-amber-400/80"
      : tone === "warm"
      ? "border-emerald-400/70"
      : "border-slate-700/80";

  return (
    <section
      aria-live="polite"
      className={`pointer-events-auto mx-auto flex w-[min(94vw,42rem)] items-center gap-3 rounded-2xl border ${toneBorder} bg-slate-950/90 px-4 py-3 shadow-2xl backdrop-blur-md`}
    >
      <div
        aria-hidden="true"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${AVATAR_BG[speaker]}`}
      >
        {speakerInfo.displayName.slice(0, 2).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            {speakerInfo.displayName}
          </span>
          <button
            type="button"
            onClick={onRepeat}
            className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            Repeat
          </button>
        </div>
        <p className="mt-0.5 text-lg leading-snug font-medium text-slate-50">
          {text}
        </p>
      </div>
    </section>
  );
}
