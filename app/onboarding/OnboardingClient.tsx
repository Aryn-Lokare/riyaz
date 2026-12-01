"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import {
  getDemoProfile,
  isDemoSessionClient,
  updateDemoProfile,
} from "@/src/lib/auth/demoSession";

export const INDIAN_LANGUAGES = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "hinglish", name: "Hinglish", native: "Hindi + English" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "mr", name: "Marathi", native: "मराठी" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "or", name: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "as", name: "Assamese", native: "অসমীয়া" },
  { code: "ur", name: "Urdu", native: "اردو" },
] as const;

const BAR_COLORS = [
  "#6a4cf5",
  "#d44df0",
  "#ff7a3d",
  "#0099ff",
  "#22c55e",
  "#ff5577",
  "#a855f7",
  "#6a4cf5",
  "#ff7a3d",
  "#0099ff",
  "#d44df0",
  "#22c55e",
];

export default function OnboardingClient() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userName, setUserName] = useState<string>("Learner");
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedLangs, setSelectedLangs] = useState<string[]>(["en"]);

  useEffect(() => {
    if (isDemoSessionClient()) {
      const demo = getDemoProfile();
      setUserName(demo.full_name);
      setSelectedLangs(demo.spoken_languages);
      setCheckingAuth(false);
      return;
    }

    if (!isSupabaseConfigured()) {
      router.replace("/auth?next=/onboarding");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    void supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!user) {
          router.replace("/auth?next=/onboarding");
          return;
        }
        const name =
          (user.user_metadata?.full_name as string | undefined) ??
          user.email ??
          "Learner";
        setUserName(name);

        const savedLangs = user.user_metadata?.spoken_languages;
        if (Array.isArray(savedLangs) && savedLangs.length > 0) {
          setSelectedLangs(savedLangs.map(String));
        } else if (typeof user.user_metadata?.spoken_language === "string") {
          setSelectedLangs([user.user_metadata.spoken_language]);
        }
        setCheckingAuth(false);
      })
      .catch(() => {
        router.replace("/auth?next=/onboarding");
      });
  }, [router]);

  function toggleLanguage(code: string) {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  // Mic test state
  const [micState, setMicState] = useState<
    "idle" | "listening" | "detected" | "denied"
  >("idle");
  const [levels, setLevels] = useState<number[]>(Array(12).fill(0.18));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  function stopMic() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close();
    ctxRef.current = null;
  }

  useEffect(() => {
    return () => stopMic();
  }, []);

  async function startMicTest() {
    setError("");
    stopMic();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      ctxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      setMicState("listening");

      let peakHits = 0;

      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const nextLevels = Array.from({ length: 12 }, (_, idx) => {
          const val = dataArray[idx + 1] ?? 0;
          return Math.max(0.18, Math.min(1, val / 170));
        });
        setLevels(nextLevels);

        const avg =
          nextLevels.reduce((acc, v) => acc + v, 0) / nextLevels.length;
        if (avg > 0.34) {
          peakHits += 1;
          if (peakHits >= 4) {
            setMicState("detected");
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setMicState("denied");
    }
  }

  async function finishOnboarding(micVerified: boolean) {
    setSaving(true);
    setError("");
    stopMic();

    try {
      const langsToSave = selectedLangs.length > 0 ? selectedLangs : ["en"];

      if (isDemoSessionClient()) {
        updateDemoProfile({
          spoken_languages: langsToSave,
          spoken_language: langsToSave[0],
          mic_tested: micVerified,
          onboarding_completed: true,
        });
      } else {
        const supabase = createSupabaseBrowserClient();
        const { error: updateErr } = await supabase.auth.updateUser({
          data: {
            spoken_languages: langsToSave,
            spoken_language: langsToSave[0],
            mic_tested: micVerified,
            onboarding_completed: true,
          },
        });

        if (updateErr) {
          setError(updateErr.message);
          setSaving(false);
          return;
        }
      }

      const uiLang =
        langsToSave.includes("hi") || langsToSave.includes("hinglish")
          ? "hi"
          : "en";
      document.cookie = `riyaz_lang=${uiLang}; path=/; max-age=31536000; SameSite=Lax`;

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Could not save preferences. Please try again.");
      setSaving(false);
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-dvh bg-[var(--canvas)] flex items-center justify-center text-sm text-[var(--ink-muted)]">
        Checking session…
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] px-4 sm:px-6 py-10 flex flex-col items-center justify-center relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[560px] h-[380px] rounded-full opacity-[0.07] blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, #6a4cf5 0%, #d44df0 50%, transparent 75%)",
        }}
      />

      <div className="relative w-full max-w-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <Link href="/" aria-label="Riyaz home">
            <img
              src="/logo.svg"
              alt="Riyaz"
              width={318}
              height={170}
              className="h-10 w-auto brightness-0 invert"
            />
          </Link>
          <span className="rounded-[var(--r-pill)] border border-[var(--hairline)] bg-[var(--surface-1)] px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
            Step {step} of 2
          </span>
        </div>

        <div className="card-floating rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 sm:p-8">
          {step === 1 ? (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
                Welcome, {userName}
              </p>
              <h1 className="text-display-md mt-2 text-[var(--ink)]">
                Select the languages you speak
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                Select one or more languages you are comfortable speaking during simulations. You can change this anytime.
              </p>

              <div
                className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                role="group"
                aria-label="Spoken languages"
              >
                {INDIAN_LANGUAGES.map((lang) => {
                  const selected = selectedLangs.includes(lang.code);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      role="checkbox"
                      aria-checked={selected}
                      onClick={() => toggleLanguage(lang.code)}
                      className={`rounded-[var(--r-md)] border p-3.5 text-left transition-all min-h-[60px] flex items-start justify-between gap-2 ${
                        selected
                          ? "bg-[var(--surface-2)] border-[var(--accent-blue)] ring-1 ring-[rgba(0,153,255,0.25)]"
                          : "bg-[var(--canvas)] border-[var(--hairline)] hover:border-[var(--ink-muted)]/50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-[var(--ink)]">
                          {lang.native}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                          {lang.name}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-bold ${
                          selected
                            ? "border-[var(--accent-blue)] bg-[var(--accent-blue)] text-black"
                            : "border-[var(--hairline)]"
                        }`}
                      >
                        {selected ? "✓" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--ink-muted)]">
                  {selectedLangs.length}{" "}
                  {selectedLangs.length === 1 ? "language" : "languages"} selected
                </span>
                <button
                  type="button"
                  disabled={selectedLangs.length === 0}
                  onClick={() => setStep(2)}
                  className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Continue to mic test →
                </button>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => {
                  stopMic();
                  setMicState("idle");
                  setStep(1);
                }}
                className="text-xs font-medium text-[var(--accent-blue)] hover:underline mb-4 inline-flex items-center gap-1"
              >
                ← Change language
              </button>

              <h1 className="text-display-md text-[var(--ink)]">
                Test your microphone
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                Say a few words out loud — like{" "}
                <span className="text-[var(--ink)]">&ldquo;Hello, I am ready&rdquo;</span>{" "}
                — to make sure voice recognition can hear you clearly.
              </p>

              {/* Live audio bars */}
              <div className="mt-6 rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--canvas)] p-6 flex flex-col items-center">
                <div
                  className="flex items-end justify-center gap-2 h-24"
                  aria-hidden="true"
                >
                  {BAR_COLORS.map((color, i) => (
                    <div
                      key={i}
                      className="w-2.5 rounded-full transition-all duration-75"
                      style={{
                        height: `${Math.round(levels[i] * 100)}%`,
                        background: color,
                        opacity: micState === "idle" ? 0.35 : 0.95,
                      }}
                    />
                  ))}
                </div>

                <p
                  className={`mt-4 text-xs font-medium ${
                    micState === "detected"
                      ? "text-[var(--success)]"
                      : micState === "denied"
                      ? "text-[var(--grad-coral)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                  aria-live="polite"
                >
                  {micState === "idle" &&
                    "Click Start Mic Test to check your microphone."}
                  {micState === "listening" &&
                    "Listening… speak a few words into your mic."}
                  {micState === "detected" &&
                    "✓ Voice detected! Your microphone is ready."}
                  {micState === "denied" &&
                    "Microphone access blocked or unavailable. You can still play using tap mode."}
                </p>

                <div className="mt-5 flex flex-wrap gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => void startMicTest()}
                    className="btn-secondary"
                  >
                    {micState === "idle" ? "🎙 Start Mic Test" : "🎙 Re-test Mic"}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="mt-4 text-xs text-[var(--grad-coral)]">
                  {error}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void finishOnboarding(false)}
                  className="btn-ghost text-xs"
                >
                  Skip and use tap mode
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void finishOnboarding(micState === "detected")}
                  className="btn-primary"
                >
                  {saving ? "Saving…" : "Go to dashboard →"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
