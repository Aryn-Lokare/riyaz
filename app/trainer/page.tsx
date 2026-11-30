"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthGuard } from "@/src/components/AuthGuard";

type AttemptRow = {
  id: string;
  learner_name: string | null;
  scenario_id: string;
  ended_at: string;
  scores: {
    safety: number;
    order: number;
    diagnosis: number;
    comms: number;
  };
  weighted_score: number;
  badge: string;
  mistakes: string[];
};

function TrainerContent() {
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [source, setSource] = useState<string>("loading");

  useEffect(() => {
    void fetch("/api/attempts")
      .then((r) => r.json())
      .then((data: { attempts?: AttemptRow[]; source?: string }) => {
        setAttempts(data.attempts ?? []);
        setSource(data.source ?? "local");
      })
      .catch(() => setSource("error"));
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/" aria-label="Riyaz home" className="inline-block mb-1">
              <img
                src="/logo.svg"
                alt="Riyaz"
                width={318}
                height={170}
                className="h-10 w-auto brightness-0 invert opacity-90 hover:opacity-100 transition-opacity"
              />
            </Link>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Trainer Class View ({source})
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              Blackout: The Night Shift — Learner Attempts
            </h1>
          </div>
          <Link
            href="/play"
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            Launch Module
          </Link>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
          {attempts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No completed attempts recorded yet. Complete a shift in{" "}
              <Link href="/play" className="text-amber-300 underline">
                /play
              </Link>{" "}
              to see scores here.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Trainee</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Safety</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Badge</th>
                  <th className="px-4 py-3">Mistakes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {attempts.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium">
                      {row.learner_name ?? "Trainee"}
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      {row.weighted_score}%
                    </td>
                    <td className="px-4 py-3 font-mono">{row.scores?.safety}%</td>
                    <td className="px-4 py-3 font-mono">{row.scores?.order}%</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                        {row.badge}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-rose-300">
                      {row.mistakes?.length ? row.mistakes.join(", ") : "None"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </main>
  );
}

export default function TrainerPage() {
  return (
    <AuthGuard>
      <TrainerContent />
    </AuthGuard>
  );
}
