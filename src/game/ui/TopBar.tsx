"use client";

import { useState } from "react";
import Link from "next/link";
import type { DialogueLang } from "../dialogue/types";
import type { ActName } from "../machine/types";

const ACTS: ActName[] = [
  "call",
  "kit",
  "investigate",
  "danger",
  "repair",
];

type TopBarProps = {
  currentAct: ActName;
  lang: DialogueLang;
  onLangChange: (lang: DialogueLang) => void;
  captionsEnabled: boolean;
  onToggleCaptions: () => void;
  speechRate: number;
  onSpeechRateChange: (rate: number) => void;
  lite2D: boolean;
  onToggleLite2D: () => void;
  handsFree: boolean;
  onToggleHandsFree: () => void;
};

export function TopBar({
  currentAct,
  lang,
  onLangChange,
  captionsEnabled,
  onToggleCaptions,
  speechRate,
  onSpeechRateChange,
  lite2D,
  onToggleLite2D,
  handsFree,
  onToggleHandsFree,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const currentIdx = ACTS.indexOf(currentAct);

  return (
    <header className="pointer-events-auto relative z-30 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/80 px-4 py-2.5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <Link href="/" aria-label="Riyaz home" className="flex items-center shrink-0">
          <img
            src="/logo.svg"
            alt="Riyaz"
            width={318}
            height={170}
            className="h-8 w-auto brightness-0 invert opacity-90 hover:opacity-100 transition-opacity"
          />
        </Link>
        <span className="text-sm font-semibold tracking-tight text-amber-300 sm:text-base">
          Blackout: The Night Shift
        </span>
        <nav aria-label="Story progress" className="hidden items-center gap-1.5 sm:flex">
          {ACTS.map((act, idx) => {
            const done = currentAct === "debrief" || idx < currentIdx;
            const active = act === currentAct;
            return (
              <span
                key={act}
                title={act}
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  active
                    ? "bg-amber-400 ring-2 ring-amber-400/40"
                    : done
                    ? "bg-emerald-400"
                    : "bg-slate-700"
                }`}
              />
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {/* Language Toggle */}
        <div
          role="group"
          aria-label="Language toggle"
          className="flex overflow-hidden rounded-lg border border-slate-700 bg-slate-900 text-xs"
        >
          <button
            type="button"
            onClick={() => onLangChange("en")}
            className={`px-2.5 py-1 font-medium ${
              lang === "en"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLangChange("hi")}
            className={`px-2.5 py-1 font-medium ${
              lang === "hi"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            हिन्दी
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen((o) => !o)}
          aria-expanded={settingsOpen}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-amber-400"
        >
          Settings
        </button>
      </div>

      {settingsOpen && (
        <div className="absolute top-12 right-4 z-40 w-64 space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-200 shadow-2xl">
          <label className="flex cursor-pointer items-center justify-between">
            <span>Captions</span>
            <input
              type="checkbox"
              checked={captionsEnabled}
              onChange={onToggleCaptions}
              className="accent-amber-400"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span>Lite 2D Mode</span>
            <input
              type="checkbox"
              checked={lite2D}
              onChange={onToggleLite2D}
              className="accent-amber-400"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span>Hands-free mic</span>
            <input
              type="checkbox"
              checked={handsFree}
              onChange={onToggleHandsFree}
              className="accent-amber-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Speech speed</span>
              <span className="font-mono text-amber-300">{speechRate.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.1}
              value={speechRate}
              onChange={(e) => onSpeechRateChange(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>
      )}
    </header>
  );
}
