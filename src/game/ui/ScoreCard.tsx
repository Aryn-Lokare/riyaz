"use client";

import Link from "next/link";
import { computeBadge, computeWeightedScore } from "../machine/scoring";
import type { BlackoutContext } from "../machine/types";

type ScoreCardProps = {
  context: BlackoutContext;
  coachSummary: string | null;
  onReplay: () => void;
};

export function ScoreCard({ context, coachSummary, onReplay }: ScoreCardProps) {
  const total = computeWeightedScore(context.score);
  const badge = computeBadge(context.score, context.mistakes);

  const bars = [
    { label: "Safety Compliance (40%)", value: context.score.safety },
    { label: "Procedure Order (25%)", value: context.score.order },
    { label: "Diagnosis Accuracy (20%)", value: context.score.diagnosis },
    { label: "Communication (15%)", value: context.score.comms },
  ];

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Module Complete
            </p>
            <h2 className="mt-1 text-2xl font-bold">Learner Score Card</h2>
          </div>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-right">
            <div className="text-xs text-emerald-300">Badge Earned</div>
            <div className="text-sm font-bold text-emerald-200">{badge}</div>
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-4xl font-extrabold text-amber-300">{total}</span>
          <span className="text-sm text-slate-400">/ 100 overall</span>
        </div>

        <div className="mt-4 space-y-2.5">
          {bars.map((b) => (
            <div key={b.label}>
              <div className="flex justify-between text-xs text-slate-300">
                <span>{b.label}</span>
                <span className="font-mono">{b.value}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${b.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {context.mistakes.length > 0 && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-xs">
            <div className="font-semibold text-rose-300">Mistakes to Review</div>
            <ul className="mt-1 list-inside list-disc text-rose-200">
              {context.mistakes.map((m, i) => (
                <li key={`${m}-${i}`}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {coachSummary && (
          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-xs text-slate-200">
            <span className="font-semibold text-amber-300">Imran Bhai: </span>
            {coachSummary}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs text-slate-300">
          <span className="font-semibold text-sky-300">Next Module: </span>
          Short Circuit at a Tailor Shop
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReplay}
            className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Play Again
          </button>
          <Link
            href="/trainer"
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-amber-400"
          >
            Trainer View
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-amber-400"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
