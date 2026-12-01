"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import {
  clearDemoSession,
  getDemoProfile,
  isDemoSessionClient,
} from "@/src/lib/auth/demoSession";
import { INDIAN_LANGUAGES } from "@/app/onboarding/OnboardingClient";
import {
  DEFAULT_GAMIFICATION,
  getTodayIsoDate,
  loadLocalGamification,
  mergeGamification,
  recordDailyDrillCompletion,
  type GamificationState,
} from "@/src/lib/gamification/progress";
import {
  getTodaysDrill,
  type DailyDrill,
} from "@/src/lib/gamification/dailyDrills";

const UPCOMING_GAMES = [
  {
    title: "The Broken Joint",
    trade: "Carpentry",
    status: "IN DESIGN",
    duration: "~12 min",
    description:
      "A structural joint fails on a live site. Inspect, measure, and call the fix before load is applied.",
  },
  {
    title: "Burn Through",
    trade: "Welding",
    status: "COMING SOON",
    duration: "~10 min",
    description:
      "Thin sheet metal starts burning through. Adjust amperage and travel speed by voice.",
  },
  {
    title: "Vital Signs",
    trade: "Healthcare Aide",
    status: "COMING SOON",
    duration: "~10 min",
    description:
      "A patient's readings drop during a routine check. Triage out loud and escalate cleanly.",
  },
  {
    title: "The Blocked Line",
    trade: "Plumbing",
    status: "COMING SOON",
    duration: "~10 min",
    description:
      "Unexpected pressure drop in a residential riser. Isolate valves and diagnose safely.",
  },
];

export default function DashboardClient() {
  const router = useRouter();
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [fullName, setFullName] = useState("Learner");
  const [spokenLanguages, setSpokenLanguages] = useState<string[]>(["en"]);
  const [micTested, setMicTested] = useState(false);
  const [gamification, setGamification] = useState<GamificationState>(
    DEFAULT_GAMIFICATION
  );
  const [drillChoiceIdx, setDrillChoiceIdx] = useState<number | null>(null);
  const [drillXpNotice, setDrillXpNotice] = useState<string | null>(null);
  const [todaysDrill, setTodaysDrill] = useState<DailyDrill>(() =>
    getTodaysDrill(0)
  );
  const [todayIso, setTodayIso] = useState<string>("");

  const drillDoneToday =
    Boolean(todayIso) && gamification.dailyDrillCompletedDate === todayIso;

  useEffect(() => {
    setTodaysDrill(getTodaysDrill());
    setTodayIso(getTodayIsoDate());
    let active = true;

    if (isDemoSessionClient()) {
      const demo = getDemoProfile();
      setFullName(demo.full_name);
      setSpokenLanguages(demo.spoken_languages);
      setMicTested(demo.mic_tested);
      setGamification(loadLocalGamification());
      setCheckingAuth(false);
      return;
    }

    if (!isSupabaseConfigured()) {
      router.replace("/auth?next=/dashboard");
      return;
    }

    const supabase = createSupabaseBrowserClient();

    void supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!active) return;
        if (!user) {
          router.replace("/auth?next=/dashboard");
          return;
        }
        if (!user.user_metadata?.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        setFullName(
          (user.user_metadata?.full_name as string | undefined) ?? "Learner"
        );
        const savedLangs = user.user_metadata?.spoken_languages;
        if (Array.isArray(savedLangs) && savedLangs.length > 0) {
          setSpokenLanguages(savedLangs.map(String));
        } else if (typeof user.user_metadata?.spoken_language === "string") {
          setSpokenLanguages([user.user_metadata.spoken_language]);
        }
        setMicTested(Boolean(user.user_metadata?.mic_tested));

        const local = loadLocalGamification();
        const remote = user.user_metadata?.gamification as
          | Partial<GamificationState>
          | undefined;
        setGamification(mergeGamification(local, remote));
        setCheckingAuth(false);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/auth?next=/dashboard");
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        router.replace("/auth?next=/dashboard");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const langLabels = spokenLanguages.map((code) => {
    const meta = INDIAN_LANGUAGES.find((l) => l.code === code);
    return meta ? `${meta.native} (${meta.name})` : code;
  });

  async function handleDrillSelect(idx: number) {
    setDrillChoiceIdx(idx);
    const option = todaysDrill.options[idx];
    if (option?.correct && !drillDoneToday) {
      const { state, xpEarned } = await recordDailyDrillCompletion();
      setGamification(state);
      if (xpEarned > 0) {
        setDrillXpNotice(`+${xpEarned} XP · Daily streak updated!`);
      }
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    clearDemoSession();
    try {
      if (isSupabaseConfigured()) {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
      }
      router.push("/");
      router.refresh();
    } catch {
      router.push("/");
      router.refresh();
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-dvh bg-[var(--canvas)] flex items-center justify-center text-sm text-[var(--ink-muted)]">
        Checking session…
      </div>
    );
  }

  const nextGoalText =
    gamification.runsCompleted === 0
      ? "Complete Blackout: The Night Shift to earn your first badge."
      : gamification.lastMistakes.length > 0
      ? `Next focus: Fix "${gamification.lastMistakes[0]}" to climb toward Job Ready.`
      : gamification.bestBadge !== "Job Ready"
      ? "Replay cleanly to unlock the Job Ready badge."
      : !gamification.pureVoiceEarned
      ? "Mastery challenge: Complete a full run using Pure Voice (0 hints)."
      : "You've mastered Blackout — keep your streak alive with today's drill!";

  const skillBars = [
    { label: "Safety", value: gamification.bestScores.safety, color: "#6a4cf5" },
    { label: "Procedure", value: gamification.bestScores.order, color: "#d44df0" },
    { label: "Diagnosis", value: gamification.bestScores.diagnosis, color: "#ff7a3d" },
    { label: "Communication", value: gamification.bestScores.comms, color: "#0099ff" },
  ];

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex flex-col">
      {/* Top nav */}
      <header className="nav-glass sticky top-0 z-40 px-4 sm:px-6 pt-4 pb-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" aria-label="Riyaz home" className="flex items-center shrink-0">
            <img
              src="/logo.svg"
              alt="Riyaz"
              width={318}
              height={170}
              className="h-9 w-auto shrink-0 brightness-0 invert"
            />
          </Link>

          {/* Desktop actions */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/onboarding"
              className="btn-secondary text-xs px-3.5 py-2 min-h-[38px]"
            >
              Language & Mic
            </Link>
            <Link
              href="/trainer"
              className="btn-secondary text-xs px-3.5 py-2 min-h-[38px]"
            >
              Trainer View
            </Link>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="btn-ghost text-xs px-3.5 py-2 min-h-[38px]"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="md:hidden btn-secondary p-2 min-h-[44px] min-w-[44px] items-center justify-center shrink-0"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-controls={menuId}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span>
          </button>
        </div>

        {/* Mobile dropdown menu */}
        {menuOpen && (
          <div
            id={menuId}
            className="md:hidden mt-3 border-t border-[var(--hairline-soft)] pt-3 flex flex-col gap-2"
            role="menu"
          >
            <Link
              href="/onboarding"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="rounded-[var(--r-md)] px-3 py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-1)] hover:text-[var(--ink)]"
            >
              Language & Mic
            </Link>
            <Link
              href="/trainer"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="rounded-[var(--r-md)] px-3 py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-1)] hover:text-[var(--ink)]"
            >
              Trainer View
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                void handleSignOut();
              }}
              disabled={signingOut}
              className="rounded-[var(--r-md)] px-3 py-2.5 text-left text-sm font-medium text-[var(--grad-coral)] hover:bg-[var(--surface-1)]"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {/* Welcome & gamification status strip */}
        <section aria-label="Learner overview" className="mb-10">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
            Simulation Dashboard
          </p>
          <h1 className="text-display-lg mt-2 text-[var(--ink)]">
            Welcome, {fullName.split(" ")[0]}.
          </h1>

          {/* Gamification + profile pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="chip cursor-default">
              🔥 {gamification.streakDays}d streak
            </span>
            <span className="chip cursor-default">
              ⚡ {gamification.xp} XP
            </span>
            <span className="chip cursor-default">
              🏆 {gamification.bestBadge ?? "Unranked"}
            </span>
            {gamification.pureVoiceEarned && (
              <span className="chip cursor-default border-violet-500/40">
                🎙 Pure Voice
              </span>
            )}
            <span className="chip cursor-default">
              {langLabels.length === 1 ? "Language" : "Languages"}:{" "}
              {langLabels.join(", ")}
            </span>
            <span className="chip cursor-default">
              {micTested ? "🎙 Mic verified" : "👆 Tap mode ready"}
            </span>
          </div>
        </section>

        {/* Mastery & Today's 2-Min Drill */}
        <section
          aria-label="Skill mastery and daily drill"
          className="grid lg:grid-cols-2 gap-5 mb-12"
        >
          {/* 4-Skill Mastery */}
          <div className="rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Your Skill Mastery
                </h2>
                <span className="text-xs text-[var(--ink-muted)]">
                  {gamification.runsCompleted}{" "}
                  {gamification.runsCompleted === 1 ? "run" : "runs"} completed
                </span>
              </div>

              <div className="space-y-3">
                {skillBars.map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[var(--ink-muted)]">{bar.label}</span>
                      <span className="font-mono text-[var(--ink)]">
                        {bar.value}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${bar.value}%`,
                          background: bar.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-5 pt-4 border-t border-[var(--hairline-soft)] text-xs text-[var(--ink-muted)]">
              {nextGoalText}
            </p>
          </div>

          {/* Today's 2-Minute Daily Drill */}
          <div className="rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
                  Today&apos;s 2-Min Drill · {todaysDrill.trade}
                </span>
                <span
                  className={`rounded-[var(--r-pill)] px-2.5 py-0.5 text-[10px] font-semibold ${
                    drillDoneToday
                      ? "bg-[rgba(34,197,94,0.15)] text-[var(--success)]"
                      : "bg-[var(--surface-2)] text-[var(--ink)]"
                  }`}
                >
                  {drillDoneToday ? "✓ Completed (+25 XP)" : "+25 XP"}
                </span>
              </div>

              <p className="text-sm text-[var(--ink)] leading-snug mb-4">
                {todaysDrill.prompt}
              </p>

              <div className="flex flex-col gap-2">
                {todaysDrill.options.map((opt, i) => {
                  const picked = drillChoiceIdx === i;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => void handleDrillSelect(i)}
                      className={`rounded-[var(--r-md)] border px-3.5 py-2.5 text-left text-xs transition-all min-h-[40px] ${
                        picked
                          ? opt.correct
                            ? "border-[rgba(34,197,94,0.5)] bg-[rgba(34,197,94,0.12)] text-[var(--success)]"
                            : "border-[rgba(255,85,119,0.5)] bg-[rgba(255,85,119,0.12)] text-[var(--grad-coral)]"
                          : "border-[var(--hairline)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--ink-muted)]/50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {drillChoiceIdx !== null && (
              <p
                className={`mt-4 text-xs leading-snug ${
                  todaysDrill.options[drillChoiceIdx]?.correct
                    ? "text-[var(--success)]"
                    : "text-[var(--grad-coral)]"
                }`}
                aria-live="polite"
              >
                <span className="font-semibold">Mentor: </span>
                {todaysDrill.options[drillChoiceIdx]?.feedback}
                {drillXpNotice ? ` (${drillXpNotice})` : ""}
              </p>
            )}
          </div>
        </section>

        {/* Live & upcoming game cards */}
        <section aria-labelledby="games-heading">
          <div className="flex items-baseline justify-between mb-6">
            <h2 id="games-heading" className="text-display-md text-[var(--ink)]">
              Voice simulations
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">
              1 live · {UPCOMING_GAMES.length} in pipeline
            </span>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Featured Live Card (DESIGN-framer gradient-spotlight-card) */}
            <article
              className="md:col-span-2 lg:col-span-2 rounded-[var(--r-xxl)] p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, #6a4cf5 0%, #d44df0 58%, #ff7a3d 100%)",
              }}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="rounded-[var(--r-pill)] bg-[var(--canvas)] text-[var(--ink)] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1">
                    Live now
                  </span>
                  <span className="rounded-[var(--r-pill)] bg-black/25 text-white text-[11px] font-medium px-2.5 py-1">
                    Electrician Safety · ~10 min
                  </span>
                  {gamification.bestScore > 0 && (
                    <span className="rounded-[var(--r-pill)] bg-black/35 text-white text-[11px] font-semibold px-2.5 py-1">
                      Best: {gamification.bestScore}%
                    </span>
                  )}
                </div>

                <h3 className="text-display-md sm:text-[38px] text-white font-medium tracking-tight">
                  Blackout: The Night Shift
                </h3>
                <p className="mt-3 text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                  It is 9 PM and a family&apos;s home is dark. Take the call, pack your
                  safety kit, isolate the main supply, verify zero volts, and restore
                  power safely using your voice.
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/play" className="btn-primary">
                  {gamification.bestScore > 0 && gamification.bestScore < 90
                    ? `Beat your ${gamification.bestScore}%`
                    : "Play simulation"}{" "}
                  <span aria-hidden="true">↗</span>
                </Link>
                <Link
                  href="/dev/scene"
                  className="rounded-[var(--r-pill)] bg-black/25 hover:bg-black/35 text-white text-xs font-medium px-4 py-2.5 min-h-[44px] inline-flex items-center transition-colors"
                >
                  Preview 3D scene
                </Link>
              </div>
            </article>

            {/* Upcoming Trade Cards */}
            {UPCOMING_GAMES.map((game) => (
              <article
                key={game.title}
                className="rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
                      {game.trade}
                    </span>
                    <span className="rounded-[var(--r-pill)] bg-[var(--surface-2)] border border-[var(--hairline)] text-[var(--ink-muted)] text-[10px] font-medium px-2.5 py-0.5">
                      {game.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--ink)] tracking-tight">
                    {game.title}
                  </h3>
                  <p className="mt-2 text-xs text-[var(--ink-muted)] leading-relaxed">
                    {game.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[var(--hairline-soft)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>{game.duration}</span>
                  <span>Locked</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
