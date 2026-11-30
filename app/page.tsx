"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { prewarmResolver } from "@/src/game/intent/resolver";

export default function HomePage() {
  const [micStatus, setMicStatus] = useState<
    "untested" | "ok" | "denied"
  >("untested");
  const [warmupState, setWarmupState] = useState<
    "warming" | "ready" | "timed_out"
  >("warming");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) setWarmupState((prev) => (prev === "warming" ? "timed_out" : prev));
    }, 3000);

    void prewarmResolver().then(() => {
      if (active) setWarmupState("ready");
    });

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const testMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus("ok");
    } catch {
      setMicStatus("denied");
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-12 text-slate-100">
      <div className="w-full max-w-xl rounded-3xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          VoiceSkill · Electrician Safety Training
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Blackout: The Night Shift
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          It is 9 PM. A family&apos;s home is dark and a child is scared. Speak
          commands in English or Hinglish to take the call, pack your kit,
          isolate the supply, verify zero volts, and restore power safely.
        </p>

        <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-300">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">
              Microphone Check (Wispr Flow + Browser STT fallback)
            </span>
            <button
              type="button"
              onClick={() => void testMic()}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 font-medium text-amber-300 hover:border-amber-400"
            >
              Test Mic
            </button>
          </div>
          <p className="mt-2 text-slate-400">
            {micStatus === "ok"
              ? "Microphone ready. Raw audio is never stored; only transcripts and safety events are logged."
              : micStatus === "denied"
              ? "Microphone access denied. You can still play using the tappable hint chips."
              : "Tap Test Mic to allow audio, or use tap chips anytime."}
          </p>
          <p className="mt-2 text-[11px] text-amber-300/90">
            {warmupState === "warming"
              ? "Getting voice resolver ready (loading embeddings & interpreter)..."
              : warmupState === "ready"
              ? "Voice resolver ready."
              : "Continuing — voice models will finish warming up in the background."}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/play"
            className="flex-1 rounded-xl bg-amber-500 px-5 py-3 text-center text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Start Night Shift
          </Link>
          <Link
            href="/trainer"
            className="rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-200 hover:border-amber-400"
          >
            Trainer View
          </Link>
          <Link
            href="/dev/voice"
            className="rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-300 hover:border-amber-400 hover:text-slate-100"
          >
            Voice Dev
          </Link>
          <Link
            href="/dev/scene"
            className="rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-400 hover:border-slate-500 hover:text-slate-200"
          >
            3D Scene Dev
          </Link>
        </div>
      </div>
    </main>
  );
}
