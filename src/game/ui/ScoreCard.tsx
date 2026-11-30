"use client";

import Link from "next/link";
import { computeBadge, computeWeightedScore } from "../machine/scoring";
import type { BlackoutContext } from "../machine/types";

type ScoreCardProps = {
  context: BlackoutContext;
  coachSummary: string | null;
  gamification?: {
    xpEarned: number;
    pureVoice: boolean;
    streakDays: number;
    isNewBest: boolean;
  } | null;
  onReplay: () => void;
};

const LADDER = ["Safety Aware", "Competent", "Job Ready"] as const;

export function ScoreCard({
  context,
  coachSummary,
  gamification,
  onReplay,
}: ScoreCardProps) {
  const total = computeWeightedScore(context.score);
  const badge = computeBadge(context.score, context.mistakes);
  const currentIdx = LADDER.indexOf(badge as (typeof LADDER)[number]);

  const bars = [
    { label: "Safety Compliance (40%)", value: context.score.safety },
    { label: "Procedure Order (25%)", value: context.score.order },
    { label: "Diagnosis Accuracy (20%)", value: context.score.diagnosis },
    { label: "Communication (15%)", value: context.score.comms },
  ];

  const replayLabel =
    badge !== "Job Ready"
      ? "Aim for Job Ready"
      : !gamification?.pureVoice
      ? "Try Pure Voice (0 hints)"
      : "Play Again";

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl my-auto">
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

        {/* XP, Streak & Pure Voice reward pills */}
        {gamification && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
              ⚡ +{gamification.xpEarned} XP
            </span>
            <span className="rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 text-xs font-semibold text-orange-200">
              🔥 {gamification.streakDays}d streak
            </span>
            {gamification.pureVoice && (
              <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-xs font-semibold text-violet-200">
                🎙 Pure Voice (+40 XP)
              </span>
            )}
            {gamification.isNewBest && (
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                ★ New Personal Best
              </span>
            )}
          </div>
        )}

        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-4xl font-extrabold text-amber-300">{total}</span>
          <span className="text-sm text-slate-400">/ 100 overall</span>
        </div>

        {/* Badge Ladder */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {LADDER.map((rung, idx) => {
            const reached = currentIdx >= idx;
            return (
              <div
                key={rung}
                className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium ${
                  reached
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-800 bg-slate-950/60 text-slate-500"
                }`}
              >
                {reached ? "✓ " : ""}
                {rung}
              </div>
            );
          })}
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
            <div className="font-semibold text-rose-300">
              Mistakes to Fix Next Run
            </div>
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
          <span className="font-semibold text-sky-300">Up Next: </span>
          Short Circuit at a Tailor Shop — coming soon
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReplay}
            className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            {replayLabel}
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
