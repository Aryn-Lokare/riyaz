"use client";

import { useState } from "react";
import type { BlackoutContext } from "../machine/types";

type StageChecklistProps = {
  context: BlackoutContext;
};

export function StageChecklist({ context }: StageChecklistProps) {
  const [open, setOpen] = useState(true);

  const items = [
    { label: "Warn family", done: context.familyWarned },
    { label: "Isolate main", done: context.isolated },
    { label: "Lockout tag", done: context.lockedOut },
    { label: "Verify 0V", done: context.verifiedDead },
    { label: "Fix terminal", done: context.terminalFixed },
    { label: "Restore supply", done: context.supplyRestored },
  ];

  return (
    <aside className="pointer-events-auto w-44 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs backdrop-blur-md">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between font-semibold text-slate-200"
      >
        <span>Safety Checklist</span>
        <span className="text-slate-400">{open ? "−" : "+"}</span>
      </button>

      {open && (
        <ul className="mt-2 space-y-1">
          {items.map((item) => (
            <li
              key={item.label}
              className={`flex items-center gap-1.5 ${
                item.done ? "text-emerald-300 line-through" : "text-slate-300"
              }`}
            >
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  item.done ? "bg-emerald-400" : "bg-slate-600"
                }`}
              />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
