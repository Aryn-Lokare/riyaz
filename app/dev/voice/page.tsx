"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useMachine } from "@xstate/react";
import { createActor } from "xstate";
import type { DialogueLang } from "@/src/game/dialogue/types";
import {
  ACTION_REGISTRY,
  actionToBlackoutEvent,
  getStateKeyFromSnapshot,
  validActions,
  type ActionId,
} from "@/src/game/intent/actions";
import {
  prewarmResolver,
  resolveUtterance,
  sessionResolutionCache,
  type ResolveUtteranceResult,
  type SimulationFlags,
} from "@/src/game/intent/resolver";
import { blackoutMachine } from "@/src/game/machine/blackoutMachine";
import { useSpeechInput } from "@/src/game/voice/useSpeechInput";

type RecordedUtterance = {
  transcript: string;
  lang: DialogueLang;
  stage: string;
  expectedActionId: string;
  resolvedActionId: string | null;
  path: string;
  confidence: number;
  latency: number;
};

type DemoRehearsalRow = {
  step: number;
  stage: string;
  transcript: string;
  lang: DialogueLang;
  resolved: string;
  path: string;
  embeddingMs: number;
  llmMs: number;
  totalMs: number;
  status: string;
};

const DEMO_REHEARSAL_SCRIPT: Array<{ transcript: string; lang: DialogueLang }> = [
  { transcript: "Hello, Sharma Electricals speaking", lang: "en" },
  { transcript: "Is the whole house dark or do neighbours have light?", lang: "en" },
  { transcript: "Any burning smell or smoke?", lang: "en" },
  { transcript: "We are coming now", lang: "en" },
  { transcript: "Take the gloves", lang: "en" },
  { transcript: "Take the tester", lang: "en" },
  { transcript: "Take the torch", lang: "en" },
  { transcript: "Ready to enter the house", lang: "en" },
  { transcript: "Open the switchboard", lang: "en" },
  { transcript: "Please stay clear of the board", lang: "en" },
  { transcript: "Switch off the main supply", lang: "en" },
  { transcript: "Put the lockout tag on the switch", lang: "en" },
  { transcript: "Check voltage with the tester", lang: "en" },
  { transcript: "Open the socket cover", lang: "en" },
  { transcript: "Tighten the neutral terminal", lang: "en" },
  { transcript: "Switch on the main supply", lang: "en" },
];

export default function DevVoicePage() {
  const [snapshot, send] = useMachine(blackoutMachine);
  const [lang, setLang] = useState<DialogueLang>("en");
  const [inputText, setInputText] = useState("");
  const [expectedActionId, setExpectedActionId] = useState<string>("AUTO");
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [bypassCache, setBypassCache] = useState(false);
  const [simulation, setSimulation] = useState<SimulationFlags>({
    llmDown: false,
    networkDown: false,
    embeddingUnavailable: false,
  });
  const [warmupStatus, setWarmupStatus] = useState<string>("warming...");
  const [resolving, setResolving] = useState(false);
  const [lastResult, setLastResult] = useState<ResolveUtteranceResult | null>(
    null
  );
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [recordings, setRecordings] = useState<RecordedUtterance[]>([]);
  const [rehearsalRunning, setRehearsalRunning] = useState(false);
  const [rehearsalRows, setRehearsalRows] = useState<DemoRehearsalRow[]>([]);

  const snapshotRef = useRef(snapshot);
  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    let active = true;
    void prewarmResolver().then((res) => {
      if (!active) return;
      setWarmupStatus(
        `ready in ${res.durationMs}ms (emb: ${res.embeddingReady ? "ok" : "err"}, llm: ${res.llmReady ? "ok" : "err"})`
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const stateKey = getStateKeyFromSnapshot(snapshot);
  const currentValidActions = useMemo(() => validActions(snapshot), [snapshot]);

  const runResolution = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setResolving(true);
      setLastTranscript(trimmed);
      try {
        const snap = snapshotRef.current;
        const currentStage = getStateKeyFromSnapshot(snap);
        const result = await resolveUtterance(trimmed, lang, snap, {
          bypassCache,
          simulation,
        });
        setLastResult(result);

        const primaryStep =
          result.executeSteps[0] ?? result.confirmStep ?? null;

        setRecordings((prev) => [
          ...prev,
          {
            transcript: trimmed,
            lang,
            stage: currentStage,
            expectedActionId:
              expectedActionId === "AUTO"
                ? primaryStep?.id ?? "NONE"
                : expectedActionId,
            resolvedActionId: primaryStep?.id ?? null,
            path: result.path,
            confidence: primaryStep?.confidence ?? 0,
            latency: result.timings.totalMs,
          },
        ]);

        if (autoAdvance) {
          for (const step of result.executeSteps) {
            const ev = actionToBlackoutEvent(step.id, step.parameters);
            if (ev) send(ev);
          }
        }
      } finally {
        setResolving(false);
      }
    },
    [autoAdvance, bypassCache, expectedActionId, lang, send, simulation]
  );

  const {
    state: voiceState,
    pipelineMode,
    startListening,
    stopListening,
  } = useSpeechInput({
    lang,
    onTranscript: (text) => {
      setInputText(text);
      void runResolution(text);
    },
  });

  const handleTriggerAction = (id: ActionId, paramItem?: string) => {
    const ev = actionToBlackoutEvent(
      id,
      paramItem ? { item: paramItem } : undefined
    );
    if (ev) send(ev);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(recordings, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `voiceskill-utterances-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runDemoRehearsal = async () => {
    setRehearsalRunning(true);
    setRehearsalRows([]);
    const actor = createActor(blackoutMachine).start();
    const localCache = new Map<string, ResolveUtteranceResult>();
    const rows: DemoRehearsalRow[] = [];

    try {
      for (let i = 0; i < DEMO_REHEARSAL_SCRIPT.length; i += 1) {
        const item = DEMO_REHEARSAL_SCRIPT[i];
        const snap = actor.getSnapshot();
        const stageBefore = getStateKeyFromSnapshot(snap);
        const res = await resolveUtterance(item.transcript, item.lang, snap, {
          cache: localCache,
          bypassCache: true,
          simulation,
        });

        const step = res.executeSteps[0] ?? res.confirmStep ?? null;
        const resolvedLabel = step
          ? step.parameters
            ? `${step.id}(${JSON.stringify(step.parameters)})`
            : step.id
          : "NONE";

        rows.push({
          step: i + 1,
          stage: stageBefore,
          transcript: item.transcript,
          lang: item.lang,
          resolved: resolvedLabel,
          path: res.path,
          embeddingMs: res.timings.embeddingMs,
          llmMs: res.timings.llmMs,
          totalMs: res.timings.totalMs,
          status: res.status,
        });

        // Advance the rehearsal actor along the demo path (auto-confirming high-risk steps in rehearsal)
        for (const s of res.executeSteps) {
          const ev = actionToBlackoutEvent(s.id, s.parameters);
          if (ev) actor.send(ev);
        }
        if (res.confirmStep) {
          const ev = actionToBlackoutEvent(
            res.confirmStep.id,
            res.confirmStep.parameters
          );
          if (ev) actor.send(ev);
        }
        setRehearsalRows([...rows]);
      }
    } finally {
      actor.stop();
      setRehearsalRunning(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-8 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              VoiceSkill Diagnostics &amp; Recorder
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              /dev/voice — Resolver Inspector
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Pre-warm: <span className="text-amber-300">{warmupStatus}</span> ·
              State: <span className="font-mono text-emerald-300">{stateKey}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sessionResolutionCache.clear();
                send({ type: "RESET" });
                setLastResult(null);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium hover:border-amber-400"
            >
              Reset Machine &amp; Cache
            </button>
            <Link
              href="/play"
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Back to /play
            </Link>
          </div>
        </header>

        {/* Controls + Failure Simulation */}
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-2">
            <h2 className="text-sm font-semibold text-amber-300">
              Test Utterance &amp; Recorder
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as DialogueLang)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="en">English (en)</option>
                <option value="hi">Hindi / Hinglish (hi)</option>
              </select>

              <select
                value={expectedActionId}
                onChange={(e) => setExpectedActionId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="AUTO">Expected: Auto / Unlabeled</option>
                <option value="NONE">Expected: NONE</option>
                {ACTION_REGISTRY.map((a) => (
                  <option key={a.id} value={a.id}>
                    Expected: {a.id}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void runResolution(inputText);
                }}
                placeholder="Type or speak an utterance..."
                className="min-w-56 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />

              <button
                type="button"
                disabled={resolving}
                onClick={() => void runResolution(inputText)}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {resolving ? "Resolving..." : "Resolve"}
              </button>

              <button
                type="button"
                onClick={
                  voiceState === "listening" ? stopListening : startListening
                }
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  voiceState === "listening"
                    ? "border-rose-400 bg-rose-600 text-white"
                    : "border-slate-700 bg-slate-800 text-amber-300 hover:border-amber-400"
                }`}
              >
                {voiceState === "listening"
                  ? "Stop Mic"
                  : `Speak (${pipelineMode})`}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="accent-amber-400"
                />
                Auto-advance state on accepted action
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={bypassCache}
                  onChange={(e) => setBypassCache(e.target.checked)}
                  className="accent-amber-400"
                />
                Bypass cache
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-amber-300">
              Fallback Simulation Toggles
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              <label className="flex cursor-pointer items-center justify-between">
                <span>LLM down</span>
                <input
                  type="checkbox"
                  checked={Boolean(simulation.llmDown)}
                  onChange={(e) =>
                    setSimulation((s) => ({ ...s, llmDown: e.target.checked }))
                  }
                  className="accent-rose-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between">
                <span>Network down</span>
                <input
                  type="checkbox"
                  checked={Boolean(simulation.networkDown)}
                  onChange={(e) =>
                    setSimulation((s) => ({
                      ...s,
                      networkDown: e.target.checked,
                    }))
                  }
                  className="accent-rose-500"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between">
                <span>Embedding unavailable</span>
                <input
                  type="checkbox"
                  checked={Boolean(simulation.embeddingUnavailable)}
                  onChange={(e) =>
                    setSimulation((s) => ({
                      ...s,
                      embeddingUnavailable: e.target.checked,
                    }))
                  }
                  className="accent-rose-500"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Resolution Details + Valid Actions */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-amber-300">
              Resolution Result &amp; Latency Breakdown
            </h2>
            {!lastResult ? (
              <p className="mt-3 text-xs text-slate-400">
                Run or speak an utterance to inspect path, similarity scores, and
                timings.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 font-mono">
                  <div>
                    Transcript:{" "}
                    <span className="text-slate-100">{lastTranscript}</span>
                  </div>
                  <div>
                    Path:{" "}
                    <span className="text-emerald-300">{lastResult.path}</span>
                  </div>
                  <div>
                    Status:{" "}
                    <span className="text-amber-300">{lastResult.status}</span>
                  </div>
                  <div>
                    Negated:{" "}
                    <span className="text-rose-300">
                      {String(lastResult.negated)}
                    </span>
                  </div>
                  <div>Embedding: {lastResult.timings.embeddingMs} ms</div>
                  <div>LLM: {lastResult.timings.llmMs} ms</div>
                  <div>
                    Total:{" "}
                    <span
                      className={
                        lastResult.timings.budgetExceeded
                          ? "text-rose-400"
                          : "text-emerald-300"
                      }
                    >
                      {lastResult.timings.totalMs} ms
                    </span>
                  </div>
                  <div>Cache hit: {String(lastResult.cacheHit)}</div>
                </div>

                {lastResult.fallbackNotice && (
                  <p className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-amber-200">
                    {lastResult.fallbackNotice}
                  </p>
                )}

                <div>
                  <h3 className="mb-1 font-semibold text-slate-300">
                    Final Actions &amp; Parameters
                  </h3>
                  {lastResult.executeSteps.length === 0 &&
                  !lastResult.confirmStep ? (
                    <p className="text-slate-400">No actions resolved.</p>
                  ) : (
                    <ul className="space-y-1">
                      {lastResult.executeSteps.map((s, idx) => (
                        <li
                          key={`${s.id}-${idx}`}
                          className="rounded border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-1.5 font-mono"
                        >
                          EXECUTE {s.id}{" "}
                          {s.parameters ? JSON.stringify(s.parameters) : ""} (conf{" "}
                          {s.confidence.toFixed(2)}, risk {s.risk})
                        </li>
                      ))}
                      {lastResult.confirmStep && (
                        <li className="rounded border border-amber-500/40 bg-amber-950/20 px-2.5 py-1.5 font-mono">
                          CONFIRM {lastResult.confirmStep.id}{" "}
                          {lastResult.confirmStep.parameters
                            ? JSON.stringify(lastResult.confirmStep.parameters)
                            : ""}{" "}
                          (conf {lastResult.confirmStep.confidence.toFixed(2)},
                          risk {lastResult.confirmStep.risk})
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="mb-1 font-semibold text-slate-300">
                    Top Embedding Similarity Scores
                  </h3>
                  {lastResult.embeddingScores.length === 0 ? (
                    <p className="text-slate-500">
                      Embeddings skipped or unavailable for this call.
                    </p>
                  ) : (
                    <div className="space-y-1 font-mono text-[11px]">
                      {lastResult.embeddingScores.map((sc, i) => (
                        <div
                          key={`${sc.id}-${i}`}
                          className="flex justify-between rounded bg-slate-950/70 px-2 py-1"
                        >
                          <span>
                            {sc.id}
                            {sc.parameters
                              ? `(${Object.values(sc.parameters).join(",")})`
                              : ""}
                          </span>
                          <span className="text-amber-300">
                            cos={sc.score.toFixed(3)} · conf=
                            {sc.confidence.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-amber-300">
              Valid Actions for {stateKey} ({currentValidActions.length})
            </h2>
            <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto text-xs">
              {currentValidActions.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-100">
                      {act.id}{" "}
                      <span className="text-[10px] font-normal text-amber-300">
                        [{act.risk}]
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {act.description}
                    </p>
                    {act.parameters && (
                      <p className="mt-0.5 font-mono text-[10px] text-emerald-300">
                        params: {JSON.stringify(act.parameters)}
                      </p>
                    )}
                  </div>
                  {!act.global && (
                    <div className="flex flex-col gap-1">
                      {act.parameters?.item ? (
                        act.parameters.item.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => handleTriggerAction(act.id, item)}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] hover:border-amber-400"
                          >
                            +{item}
                          </button>
                        ))
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTriggerAction(act.id)}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] hover:border-amber-400"
                        >
                          Trigger
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Rehearsal Helper */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">
                Demo Rehearsal Helper
              </h2>
              <p className="text-xs text-slate-400">
                Runs the full 16-step demo script through the real resolver
                pipeline and prints per-phrase latency and path.
              </p>
            </div>
            <button
              type="button"
              disabled={rehearsalRunning}
              onClick={() => void runDemoRehearsal()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {rehearsalRunning ? "Running Rehearsal..." : "Run Demo Rehearsal"}
            </button>
          </div>

          {rehearsalRows.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Stage</th>
                    <th className="py-2 pr-3">Phrase</th>
                    <th className="py-2 pr-3">Resolved</th>
                    <th className="py-2 pr-3">Path</th>
                    <th className="py-2 pr-3">Emb ms</th>
                    <th className="py-2 pr-3">LLM ms</th>
                    <th className="py-2">Total ms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {rehearsalRows.map((row) => (
                    <tr key={row.step}>
                      <td className="py-1.5 pr-3">{row.step}</td>
                      <td className="py-1.5 pr-3 text-slate-400">{row.stage}</td>
                      <td className="py-1.5 pr-3 font-sans">{row.transcript}</td>
                      <td className="py-1.5 pr-3 text-emerald-300">
                        {row.resolved}
                      </td>
                      <td className="py-1.5 pr-3 text-amber-300">{row.path}</td>
                      <td className="py-1.5 pr-3">{row.embeddingMs}</td>
                      <td className="py-1.5 pr-3">{row.llmMs}</td>
                      <td className="py-1.5">{row.totalMs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Utterance Recorder */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">
                Utterance Recorder ({recordings.length})
              </h2>
              <p className="text-xs text-slate-400">
                Records transcripts and metadata only (no raw audio stored).
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={recordings.length === 0}
                onClick={handleDownloadJson}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                Download JSON
              </button>
              <button
                type="button"
                disabled={recordings.length === 0}
                onClick={() => setRecordings([])}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>

          {recordings.length > 0 && (
            <div className="mt-3 max-h-60 overflow-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-1.5 pr-3">Transcript</th>
                    <th className="py-1.5 pr-3">Lang</th>
                    <th className="py-1.5 pr-3">Stage</th>
                    <th className="py-1.5 pr-3">Expected</th>
                    <th className="py-1.5 pr-3">Resolved</th>
                    <th className="py-1.5 pr-3">Path</th>
                    <th className="py-1.5 pr-3">Conf</th>
                    <th className="py-1.5">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recordings.map((rec, i) => (
                    <tr key={`${rec.transcript}-${i}`}>
                      <td className="py-1.5 pr-3 font-sans">{rec.transcript}</td>
                      <td className="py-1.5 pr-3">{rec.lang}</td>
                      <td className="py-1.5 pr-3">{rec.stage}</td>
                      <td className="py-1.5 pr-3">{rec.expectedActionId}</td>
                      <td className="py-1.5 pr-3 text-emerald-300">
                        {rec.resolvedActionId ?? "NONE"}
                      </td>
                      <td className="py-1.5 pr-3 text-amber-300">{rec.path}</td>
                      <td className="py-1.5 pr-3">{rec.confidence.toFixed(2)}</td>
                      <td className="py-1.5">{rec.latency} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
