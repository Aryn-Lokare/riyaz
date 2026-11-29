"use client";

import type { IntentId } from "../intent/types";

export type HintChip = {
  intent: IntentId;
  label: string;
};

type HintChipsProps = {
  transcript: string;
  chips: HintChip[];
  onChipSelect: (intent: IntentId) => void;
};

export function HintChips({ transcript, chips, onChipSelect }: HintChipsProps) {
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      {transcript && (
        <div className="rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1 text-xs text-slate-200">
          <span className="text-slate-400">I heard: </span>
          <span className="font-medium text-amber-200">&ldquo;{transcript}&rdquo;</span>
        </div>
      )}

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="text-[11px] text-slate-400">Try saying:</span>
          {chips.map((chip) => (
            <button
              key={chip.intent}
              type="button"
              onClick={() => onChipSelect(chip.intent)}
              className="rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1 text-xs font-medium text-slate-100 transition hover:border-amber-400 hover:bg-slate-800"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
