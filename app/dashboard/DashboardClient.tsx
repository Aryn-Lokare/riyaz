"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import { INDIAN_LANGUAGES } from "@/app/onboarding/OnboardingClient";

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
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [fullName, setFullName] = useState("Learner");
  const [spokenLanguages, setSpokenLanguages] = useState<string[]>(["en"]);
  const [micTested, setMicTested] = useState(false);

  useEffect(() => {
    let active = true;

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

  if (checkingAuth) {
    return (
      <div className="min-h-dvh bg-[var(--canvas)] flex items-center justify-center text-sm text-[var(--ink-muted)]">
        Checking session…
      </div>
    );
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex flex-col">
      {/* Top nav */}
      <header className="nav-glass sticky top-0 z-40 px-4 sm:px-6 pt-4 pb-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" aria-label="Riyaz home" className="flex items-center">
            <img
              src="/logo.svg"
              alt="Riyaz"
              width={318}
              height={170}
              className="h-9 w-auto brightness-0 invert"
            />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/onboarding"
              className="btn-secondary text-xs px-3.5 py-2 min-h-[38px]"
            >
              Language & Mic
            </Link>
            <Link
              href="/trainer"
              className="hidden sm:inline-flex btn-secondary text-xs px-3.5 py-2 min-h-[38px]"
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
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {/* Welcome & learner settings strip */}
        <section aria-label="Learner overview" className="mb-10">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
            Simulation Dashboard
          </p>
          <h1 className="text-display-lg mt-2 text-[var(--ink)]">
            Welcome, {fullName.split(" ")[0]}.
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="chip cursor-default">
              {langLabels.length === 1 ? "Language" : "Languages"}:{" "}
              {langLabels.join(", ")}
            </span>
            <span className="chip cursor-default">
              {micTested ? "🎙 Mic verified" : "👆 Tap mode ready"}
            </span>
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
                  Play simulation <span aria-hidden="true">↗</span>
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
