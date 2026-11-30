import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import LandingClient from "./_components/LandingClient";
import type { Lang } from "@/content/i18n";

async function DynamicLanding() {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieLang = cookieStore.get("riyaz_lang")?.value;
  const acceptLang = headerStore.get("accept-language") ?? "";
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

  const initialLang: Lang =
    cookieLang === "hi" || cookieLang === "en"
      ? cookieLang
      : acceptLang.toLowerCase().startsWith("hi")
      ? "hi"
      : "en";

  return <LandingClient initialLang={initialLang} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingClient initialLang="en" />}>
      <DynamicLanding />
    </Suspense>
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
