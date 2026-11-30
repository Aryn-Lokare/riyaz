"use client";

import { useState } from "react";
import type { ActionId } from "../intent/actions";
import type { IntentId } from "../intent/types";

export type HintChip = {
  intent: IntentId;
  label: string;
};

export type ActionDrawerOption = {
  key: string;
  id: ActionId;
  label: string;
  description: string;
  parameters?: Record<string, string>;
};

type HintChipsProps = {
  transcript: string;
  chips: HintChip[];
  onChipSelect: (intent: IntentId) => void;
  allActions?: ActionDrawerOption[];
  onActionSelect?: (id: ActionId, parameters?: Record<string, string>) => void;
};

export function HintChips({
  transcript,
  chips,
  onChipSelect,
  allActions = [],
  onActionSelect,
}: HintChipsProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="pointer-events-auto relative flex flex-col items-center gap-2">
      {transcript && (
        <div className="rounded-full border border-slate-700 bg-slate-900/90 px-3 py-1 text-xs text-slate-200">
          <span className="text-slate-400">I heard: </span>
          <span className="font-medium text-amber-200">&ldquo;{transcript}&rdquo;</span>
        </div>
      )}

      {(chips.length > 0 || allActions.length > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {chips.length > 0 && (
            <span className="text-[11px] text-slate-400">Try saying:</span>
          )}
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
          {allActions.length > 0 && onActionSelect && (
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-expanded={drawerOpen}
              className="rounded-full border border-amber-500/50 bg-slate-900/95 px-3 py-1 text-xs font-semibold text-amber-300 transition hover:border-amber-400 hover:bg-slate-800"
            >
              {drawerOpen ? "Close Actions" : "All Actions"}
            </button>
          )}
        </div>
      )}

      {drawerOpen && allActions.length > 0 && onActionSelect && (
        <div className="w-[min(92vw,34rem)] rounded-2xl border border-slate-700 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Valid Actions ({allActions.length})</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-slate-400 hover:text-slate-200"
            >
              Hide
            </button>
          </div>
          <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {allActions.map((act) => (
              <button
                key={act.key}
                type="button"
                onClick={() => {
                  onActionSelect(act.id, act.parameters);
                  setDrawerOpen(false);
                }}
                className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-left text-xs text-slate-100 transition hover:border-amber-400 hover:bg-slate-800"
              >
                <div className="font-semibold text-amber-300">{act.label}</div>
                <div className="line-clamp-1 text-[11px] text-slate-400">
                  {act.description}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
