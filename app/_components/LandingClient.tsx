"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useId,
  type FormEvent,
} from "react";
import Link from "next/link";
import { content, type Lang } from "@/content/i18n";
import { useLenis } from "@/hooks/useLenis";
import { useReturningLearner } from "@/hooks/useReturningLearner";

/* ─── helpers ─────────────────────────────────────────────────────────────── */
function t<T extends Record<string, string>>(obj: T, lang: Lang): string {
  return lang in obj ? obj[lang as keyof T] : obj["en" as keyof T];
}

type RevealVariant = "up" | "scale" | "left" | "right";

const REVEAL_INITIAL: Record<RevealVariant, string> = {
  up: "translateY(18px)",
  scale: "translateY(14px) scale(0.965)",
  left: "translateX(-18px)",
  right: "translateX(18px)",
};

/** GPU-only scroll reveal — first scroll-into-view only, static for reduced motion */
function Reveal({
  children,
  delay = 0,
  variant = "up",
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  variant?: RevealVariant;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    el.style.opacity = "0";
    el.style.transform = REVEAL_INITIAL[variant];
    el.style.transition = `opacity 580ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform 580ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.style.opacity = "1";
          el.style.transform = "none";
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "-30px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [delay, variant]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/* ─── audio bars ──────────────────────────────────────────────────────────── */
const BAR_COLORS = [
  "#6a4cf5","#d44df0","#ff7a3d","#0099ff","#22c55e",
  "#ff5577","#a855f7","#6a4cf5","#ff7a3d","#0099ff",
  "#d44df0","#22c55e",
];

function AudioBars({ pulse = false, count = 12 }: { pulse?: boolean; count?: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        el.querySelectorAll<HTMLDivElement>(".bar-anim").forEach((bar) => {
          bar.style.animationPlayState = entry.isIntersecting ? "running" : "paused";
        });
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="flex items-end gap-[3px] sm:gap-[5px] h-16 sm:h-24 select-none"
    >
      {BAR_COLORS.slice(0, count).map((color, i) => {
        const h = 25 + Math.abs(Math.sin(i * 1.1 + 0.3)) * 60 + 15;
        const dur = 1.0 + (i % 5) * 0.18;
        const delay = (i * 0.1) % 0.9;
        return (
          <div
            key={i}
            className="bar-anim rounded-full"
            style={{
              width: "7px",
              height: `${h}%`,
              background: color,
              opacity: 0.85,
              transformOrigin: "bottom",
              animation: `bar-idle ${dur}s ease-in-out ${delay}s infinite`,
              animationPlayState: pulse ? "running" : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

/* ─── demo card ───────────────────────────────────────────────────────────── */
function DemoCard() {
  const [chosen, setChosen] = useState<{
    response: string;
    tone: "safe" | "warn";
    idx: number;
  } | null>(null);
  const [pulse, setPulse] = useState(false);

  function handleSelect(response: string, tone: "safe" | "warn", idx: number) {
    setChosen({ response, tone, idx });
    setPulse(true);
    setTimeout(() => setPulse(false), 600);
  }

  return (
    <div
      className="card-floating rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)]/90 backdrop-blur-md p-4 sm:p-5 w-full max-w-xl text-left"
      role="region"
      aria-label="Interactive simulation demo"
    >
      {/* top row: status + audio bars */}
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--grad-orange)] animate-pulse" aria-hidden="true" />
          <span className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
            {content.demoCard.trade} · Live preview
          </span>
        </div>
        <div className="h-6 flex items-end overflow-hidden">
          <AudioBars pulse={pulse} count={10} />
        </div>
      </div>

      {/* scenario */}
      <p className="text-sm text-[var(--ink)] leading-snug">
        {content.demoCard.prompt}
      </p>

      {/* mentor response */}
      {chosen && (
        <div
          className={`mt-3 rounded-[var(--r-md)] px-3 py-2 text-xs leading-snug ${
            chosen.tone === "warn"
              ? "bg-[rgba(255,85,119,0.12)] text-[var(--grad-coral)] border border-[rgba(255,85,119,0.25)]"
              : "bg-[rgba(34,197,94,0.1)] text-[var(--success)] border border-[rgba(34,197,94,0.2)]"
          }`}
          aria-live="polite"
        >
          <span className="font-semibold">Mentor: </span>
          {chosen.response}
        </div>
      )}

      {/* chips + voice link */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {content.demoCard.choices.map((c, i) => (
          <button
            key={c.label}
            type="button"
            onClick={() => handleSelect(c.response, c.tone as "safe" | "warn", i)}
            className={`chip text-left ${chosen?.idx === i ? "chip-active" : ""}`}
            aria-pressed={chosen?.idx === i}
          >
            {c.label}
          </button>
        ))}
        <Link
          href="/auth"
          className="ml-auto text-xs font-medium text-[var(--accent-blue)] hover:underline whitespace-nowrap py-1.5"
        >
          🎙 {content.demoCard.ghostCta} →
        </Link>
      </div>
    </div>
  );
}

/* ─── nav ─────────────────────────────────────────────────────────────────── */
function Nav({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  return (
    <nav
      className="nav-glass fixed top-0 inset-x-0 z-50 flex items-center px-4 sm:px-6 pt-4 pb-3"
      aria-label="Main navigation"
    >
      <div className="max-w-6xl mx-auto w-full grid grid-cols-2 md:grid-cols-3 items-center">
        {/* Left: desktop links / mobile brand */}
        <div className="flex items-center">
          <Link href="/" aria-label="Riyaz home" className="md:hidden flex items-center">
            <img
              src="/logo.svg"
              alt={content.nav.brand}
              width={318}
              height={170}
              className="h-9 w-auto brightness-0 invert"
            />
          </Link>
          <ul className="hidden md:flex items-center gap-6">
            {content.nav.links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Center: desktop brand wordmark */}
        <div className="hidden md:flex justify-center">
          <Link href="/" aria-label="Riyaz home" className="flex items-center">
            <img
              src="/logo.svg"
              alt={content.nav.brand}
              width={318}
              height={170}
              className="h-11 w-auto brightness-0 invert"
            />
          </Link>
        </div>

        {/* Right: lang toggle + CTA + mobile hamburger */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            className="hidden md:inline-flex btn-secondary text-xs px-3 py-1 min-h-[36px]"
            aria-label={lang === "en" ? "Switch to हिन्दी" : "Switch to English"}
          >
            {lang === "en" ? content.footer.langToggle.hi : content.footer.langToggle.en}
          </button>

          <Link href="/auth" className="btn-primary text-xs px-4 py-2 min-h-[36px]">
            {content.nav.cta}
          </Link>

          <button
            type="button"
            className="md:hidden btn-secondary p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Open menu"
            aria-controls={menuId}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true">{open ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {open && (
        <div
          id={menuId}
          className="absolute top-full inset-x-0 bg-[var(--canvas)] border-b border-hairline-soft px-4 py-4 flex flex-col gap-3 md:hidden"
          role="menu"
        >
          {content.nav.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] py-1"
            >
              {l.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => { setLang(lang === "en" ? "hi" : "en"); setOpen(false); }}
            className="btn-secondary text-sm w-fit"
          >
            {lang === "en" ? content.footer.langToggle.hi : content.footer.langToggle.en}
          </button>
        </div>
      )}
    </nav>
  );
}

/* ─── returning banner ─────────────────────────────────────────────────────── */
function ReturningBanner() {
  const learner = useReturningLearner();
  if (!learner.isReturning) return null;

  return (
    <div
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:left-auto sm:right-6 sm:w-80 z-40 rounded-[var(--r-xl)] border border-hairline bg-[var(--surface-1)] card-floating p-4"
      role="complementary"
      aria-label="Continue your simulation"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--ink)]">Continue your simulation</p>
          {learner.lastAct && (
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">Last: {learner.lastAct}</p>
          )}
          {learner.nextBadge && learner.badgeProgress != null && (
            <div className="mt-2">
              <p className="text-[11px] text-[var(--ink-muted)]">Next: {learner.nextBadge}</p>
              <div className="mt-1 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent-blue)]"
                  style={{ width: `${Math.round(learner.badgeProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        {learner.streakDays && learner.streakDays > 1 ? (
          <span className="chip text-[11px]">🔥 {learner.streakDays}d</span>
        ) : null}
      </div>
      <Link href="/auth" className="btn-primary w-full mt-3 justify-center text-xs">
        Resume
      </Link>
    </div>
  );
}

/* ─── accordion FAQ ─────────────────────────────────────────────────────────── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-b border-[var(--hairline-soft)] last:border-0">
      <button
        type="button"
        className="w-full flex items-center justify-between gap-4 py-5 text-left"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-sm font-medium text-[var(--ink)]">{q}</span>
        <span
          aria-hidden="true"
          className="shrink-0 text-[var(--ink-muted)] text-lg transition-transform duration-200"
          style={{ transform: open ? "rotate(45deg)" : "none" }}
        >
          +
        </span>
      </button>
      {open && (
        <div id={id} role="region" className="pb-5">
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{a}</p>
        </div>
      )}
    </div>
  );
}

/* ─── interest form ──────────────────────────────────────────────────────────── */
function InterestForm({ vote }: { vote: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const emailId = useId();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setErrorMsg("Please enter your email."); return; }
    setStatus("loading");
    setErrorMsg("");
    try {
      const res = await fetch("/api/interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), vote }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) { setErrorMsg(json.error ?? "Something went wrong."); setStatus("error"); }
      else setStatus("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <p className="text-sm text-[var(--success)]">
        ✓ You&apos;re on the list. We&apos;ll notify you at <strong>{email}</strong>.
      </p>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate>
      <label htmlFor={emailId} className="sr-only">{content.trades.optIn.label}</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={emailId}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setErrorMsg(""); }}
          placeholder={content.trades.optIn.placeholder}
          className="flex-1 rounded-[var(--r-md)] bg-[var(--surface-1)] border border-[var(--hairline)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
          aria-describedby={errorMsg ? `${emailId}-err` : undefined}
          aria-invalid={!!errorMsg}
        />
        <button type="submit" className="btn-primary" disabled={status === "loading"}>
          {status === "loading" ? "…" : content.trades.optIn.cta}
        </button>
      </div>
      {errorMsg && (
        <p id={`${emailId}-err`} className="mt-1 text-xs text-[var(--grad-coral)]" role="alert">{errorMsg}</p>
      )}
      <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{content.trades.optIn.disclaimer}</p>
    </form>
  );
}

/* ─── trade card ─────────────────────────────────────────────────────────────── */
function TradeCard({
  title, trade, tag, description, href, isLive = false,
}: {
  title: string; trade: string; tag: string; description: string; href?: string; isLive?: boolean;
}) {
  const inner = (
    <div
      className={`rounded-[var(--r-xl)] border p-5 h-full flex flex-col transition-all duration-200 ${
        isLive
          ? "hover:scale-[1.02]"
          : "opacity-55 cursor-default select-none"
      }`}
      style={
        isLive
          ? { background: "linear-gradient(135deg,rgba(106,76,245,0.18),rgba(212,77,240,0.08))", borderColor: "rgba(106,76,245,0.5)" }
          : { background: "var(--surface-1)", borderColor: "var(--hairline)" }
      }
    >
      <div className="flex items-center gap-2 mb-3">
        <span
          className={`rounded-full text-[10px] font-bold px-2 py-0.5 ${
            isLive ? "bg-[var(--success)] text-[var(--canvas)]" : "bg-[var(--surface-2)] text-[var(--ink-muted)]"
          }`}
        >
          {tag}
        </span>
      </div>
      <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)] mb-1">{trade}</p>
      <h3 className="text-sm font-semibold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-muted)] mt-2 leading-relaxed flex-1">{description}</p>
      {isLive && (
        <span className="mt-4 btn-primary w-full justify-center text-xs">
          Try it free →
        </span>
      )}
    </div>
  );

  return isLive && href ? (
    <Link href={href} className="block">
      {inner}
    </Link>
  ) : (
    <div>{inner}</div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/*  MAIN PAGE                                                                  */
/* ═══════════════════════════════════════════════════════════════════════════ */
export default function LandingClient({ initialLang = "en" }: { initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [vote, setVote] = useState<string | null>(null);
  useLenis();

  function setLang(next: Lang) {
    setLangState(next);
    document.cookie = `riyaz_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }

  return (
    <>
      {/* Scroll progress indicator */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-[60] h-[2px] origin-left pointer-events-none"
        style={{
          transform: "scaleX(var(--scroll-progress, 0))",
          background:
            "linear-gradient(90deg, #6a4cf5 0%, #d44df0 55%, #ff7a3d 100%)",
        }}
      />

      {/* Skip link */}
      <a href="#main-content" className="skip-link">Skip to content</a>

      <Nav lang={lang} setLang={setLang} />
      <ReturningBanner />

      <main id="main-content">

        {/* ── HERO ──────────────────────────────────────────────────────────── */}
        <section
          aria-label="Hero"
          className="relative min-h-dvh flex flex-col justify-between pt-32 pb-10 px-4 sm:px-6 overflow-hidden"
        >
          {/* Background sweeping arc + subtle violet-magenta spotlight (DESIGN-framer dark canvas) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              transform: "translateY(calc(var(--scroll-progress, 0) * -90px))",
            }}
          >
            {/* Soft sweeping diagonal arc inspired by reference */}
            <div
              className="absolute -top-[45%] left-1/2 -translate-x-1/2 w-[1400px] h-[1400px] rounded-full opacity-[0.06]"
              style={{
                border: "48px solid rgba(255,255,255,0.65)",
                filter: "blur(36px)",
              }}
            />
            <div
              className="absolute top-[18%] left-1/2 -translate-x-1/2 w-[620px] h-[420px] rounded-full opacity-[0.09] blur-3xl"
              style={{
                background:
                  "radial-gradient(ellipse at center, #6a4cf5 0%, #d44df0 45%, transparent 75%)",
              }}
            />
          </div>

          {/* Centered poster stack */}
          <div className="relative flex-1 flex flex-col items-center justify-center text-center max-w-4xl mx-auto w-full">
            <Reveal>
              <span className="inline-flex items-center rounded-[var(--r-pill)] border border-[var(--hairline)] bg-[var(--surface-1)] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
              </span>
            </Reveal>

            <Reveal delay={60}>
              <h1 className="text-display-xl mt-6 text-[var(--ink)] max-w-3xl">
                {t(content.hero.h1, lang)}
              </h1>
            </Reveal>

            <Reveal delay={120}>
              <p className="mt-5 text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-xl mx-auto">
                {t(content.hero.sub, lang)}
              </p>
            </Reveal>

            <Reveal delay={160}>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/auth" className="btn-primary">
                  {t(content.hero.cta1, lang)} <span aria-hidden="true">↗</span>
                </Link>
                <Link href="/auth" className="btn-secondary">
                  {t(content.hero.cta2, lang)} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </Reveal>

            {/* Compact interactive demo card centered below CTAs */}
            <Reveal delay={200} className="mt-10 w-full flex justify-center">
              <DemoCard />
            </Reveal>
          </div>

          {/* Bottom dot-separated microcopy strip (from reference layout) */}
          <Reveal delay={240}>
            <p className="relative mt-10 text-center text-xs text-[var(--ink-muted)] tracking-tight">
              {t(content.hero.microcopy, lang).replace(/\. /g, " · ").replace(/\.$/, "")}
            </p>
          </Reveal>
        </section>

        {/* ── STRIP ─────────────────────────────────────────────────────────── */}
        <section aria-label="Built for" className="border-y border-hairline">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
            <Reveal>
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--ink-muted)] mb-4 text-center">
                {content.strip.lead}
              </p>
            </Reveal>
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 border border-hairline rounded-[var(--r-lg)] overflow-hidden">
              {content.strip.venues.map((v) => (
                <Reveal key={v}>
                  <div className="px-5 py-4 text-sm font-medium text-center text-[var(--ink)]">{v}</div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── PROBLEM ──────────────────────────────────────────────────────── */}
        <section
          aria-labelledby="problem-heading"
          className="section-pad max-w-4xl mx-auto px-4 sm:px-6"
        >
          <Reveal>
            <h2 id="problem-heading" className="text-display-lg text-[var(--ink)]">
              {content.problem.headline}
            </h2>
          </Reveal>
          {content.problem.lines.map((line, i) => (
            <Reveal key={i} delay={i * 60}>
              <p className="mt-4 text-base text-[var(--ink-muted)] leading-relaxed">{line}</p>
            </Reveal>
          ))}
        </section>

        {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <Reveal>
              <h2 id="how-heading" className="text-display-lg text-[var(--ink)] mb-10">
                {content.howItWorks.headline}
              </h2>
            </Reveal>
            <div className="grid sm:grid-cols-3 gap-6">
              {content.howItWorks.steps.map((s, i) => (
                <Reveal key={s.n} delay={i * 90} variant="scale">
                  <div className="rounded-[var(--r-xl)] border border-hairline bg-[var(--surface-1)] p-6 h-full">
                    <span
                      className="text-display-md font-semibold"
                      style={{ color: ["#6a4cf5","#d44df0","#ff7a3d"][i] }}
                    >
                      {s.n}
                    </span>
                    <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{s.label}</p>
                    <p className="mt-2 text-xs text-[var(--ink-muted)] leading-relaxed">{s.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* Primary CTA mid-page */}
            <Reveal delay={100}>
              <div className="mt-10 flex justify-center">
                <Link href="/auth" className="btn-primary">{t(content.hero.cta1, lang)}</Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── WHY IT STICKS ────────────────────────────────────────────────── */}
        <section
          aria-labelledby="why-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <Reveal>
              <h2 id="why-heading" className="text-display-lg text-[var(--ink)] mb-10">
                {content.whyItSticks.headline}
              </h2>
            </Reveal>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {content.whyItSticks.points.map((p, i) => (
                <Reveal key={p.title} delay={i * 75} variant="scale">
                  <div className="rounded-[var(--r-xl)] border border-hairline bg-[var(--surface-1)] p-6 h-full">
                    <span className="text-2xl" aria-hidden="true">{p.icon}</span>
                    <h3 className="mt-3 text-sm font-semibold text-[var(--ink)]">{p.title}</h3>
                    <p className="mt-2 text-xs text-[var(--ink-muted)] leading-relaxed">{p.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── SKILLS ───────────────────────────────────────────────────────── */}
        <section
          aria-labelledby="skills-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <Reveal>
              <h2 id="skills-heading" className="text-display-lg text-[var(--ink)] mb-8">
                {content.skills.headline}
              </h2>
            </Reveal>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
              {content.skills.skills.map((s, i) => (
                <Reveal key={s.label} delay={i * 50}>
                  <div
                    className="rounded-[var(--r-xl)] p-5 border"
                    style={{
                      background: `linear-gradient(135deg, ${s.color}22, transparent)`,
                      borderColor: `${s.color}44`,
                    }}
                  >
                    <p className="text-sm font-semibold text-[var(--ink)]">{s.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* Badge ladder */}
            <Reveal>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                {content.skills.ladder.map((badge, i) => (
                  <React.Fragment key={badge}>
                    <span className="chip">{badge}</span>
                    {i < content.skills.ladder.length - 1 && (
                      <span className="text-[var(--ink-muted)] text-sm hidden sm:inline" aria-hidden="true">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <p className="mt-3 text-xs text-[var(--ink-muted)]">{content.skills.ladderNote}</p>
            </Reveal>
          </div>
        </section>

        {/* ── TRADES ───────────────────────────────────────────────────────── */}
        <section
          id="trades"
          aria-labelledby="trades-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <Reveal>
              <h2 id="trades-heading" className="text-display-lg text-[var(--ink)]">
                {content.trades.headline}
              </h2>
            </Reveal>
            <Reveal delay={40}>
              <p className="mt-3 text-sm text-[var(--ink-muted)] leading-relaxed max-w-2xl mb-10">
                {content.trades.sub}
              </p>
            </Reveal>

            {/* Grid: live first, then planned */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
              <Reveal variant="scale">
                <TradeCard
                  isLive
                  title={content.trades.live.title}
                  trade={content.trades.live.trade}
                  tag={content.trades.live.tag}
                  description={content.trades.live.description}
                  href="/auth"
                />
              </Reveal>
              {content.trades.planned.map((c, i) => (
                <Reveal key={c.title} delay={(i + 1) * 65} variant="scale">
                  <TradeCard
                    title={c.title}
                    trade={c.trade}
                    tag={c.tag}
                    description={c.description}
                  />
                </Reveal>
              ))}
            </div>

            {/* Vote */}
            <Reveal>
              <p className="text-sm font-medium text-[var(--ink)] mb-3">
                {content.trades.vote.prompt}
              </p>
              <div className="flex flex-wrap gap-2 mb-6">
                {content.trades.vote.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setVote(opt)}
                    className={`chip ${vote === opt ? "chip-active" : ""}`}
                    aria-pressed={vote === opt}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </Reveal>

            {/* Opt-in */}
            <Reveal delay={60}>
              <div className="rounded-[var(--r-xl)] border border-hairline bg-[var(--surface-1)] p-5 max-w-lg">
                <p className="text-sm font-medium text-[var(--ink)] mb-3">
                  {content.trades.optIn.label}
                </p>
                <InterestForm vote={vote ?? ""} />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── TRAINERS ─────────────────────────────────────────────────────── */}
        <section
          id="trainers"
          aria-labelledby="trainers-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid md:grid-cols-2 gap-10 items-start">
              <Reveal variant="left">
                <div>
                  <h2 id="trainers-heading" className="text-display-lg text-[var(--ink)]">
                    {content.trainers.headline}
                  </h2>
                  <p className="mt-4 text-sm text-[var(--ink-muted)] leading-relaxed">
                    {content.trainers.sub}
                  </p>
                </div>
              </Reveal>
              <div>
                <ul className="space-y-3 mb-6" role="list">
                  {content.trainers.points.map((pt, i) => (
                    <Reveal key={pt} delay={i * 60}>
                      <li className="flex items-start gap-3 text-sm text-[var(--ink-muted)]">
                        <span
                          className="mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: "#6a4cf5" }}
                          aria-hidden="true"
                        />
                        {pt}
                      </li>
                    </Reveal>
                  ))}
                </ul>
                <Reveal delay={140}>
                  <Link href="/auth" className="btn-primary">
                    {content.trainers.cta}
                  </Link>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────────────── */}
        <section
          aria-labelledby="faq-heading"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-2xl mx-auto px-4 sm:px-6">
            <Reveal>
              <h2 id="faq-heading" className="text-display-lg text-[var(--ink)] mb-8">
                Questions
              </h2>
            </Reveal>
            {content.faq.map((item) => (
              <Reveal key={item.q}>
                <FaqItem q={item.q} a={item.a} />
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── FINAL CTA ─────────────────────────────────────────────────────── */}
        <section
          aria-label="Start a simulation"
          className="section-pad border-t border-hairline"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
            <Reveal>
              <h2 className="text-display-xxl text-[var(--ink)]">
                {t(content.finalCta.headline, lang)}
              </h2>
            </Reveal>
            <Reveal delay={80}>
              <p className="mt-5 text-base text-[var(--ink-muted)]">
                {t(content.finalCta.sub, lang)}
              </p>
            </Reveal>
            <Reveal delay={120}>
              <div className="mt-8">
                <Link href="/auth" className="btn-primary text-base px-8 py-4">
                  {t(content.finalCta.cta, lang)}
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

      </main>

      {/* ── FOOTER ────────────────────────────────────────────────────────── */}
      <footer
        className="border-t border-hairline-soft px-4 sm:px-6 py-14"
        role="contentinfo"
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <Link href="/" aria-label="Riyaz home" className="inline-block">
              <img
                src="/logo.svg"
                alt={content.footer.brand}
                width={318}
                height={170}
                className="h-14 w-auto brightness-0 invert opacity-90"
              />
            </Link>
            <p className="text-xs text-[var(--ink-muted)] mt-2">{content.footer.tagline}</p>
          </div>
          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-4">
              {content.footer.links.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            className="btn-ghost text-xs px-3 py-1 min-h-[36px]"
            aria-label={lang === "en" ? "Switch to हिन्दी" : "Switch to English"}
          >
            {lang === "en" ? content.footer.langToggle.hi : content.footer.langToggle.en}
          </button>
        </div>
        <p className="max-w-6xl mx-auto mt-8 text-[11px] text-[var(--ink-muted)]">
          {content.footer.copy}
        </p>
      </footer>
    </>
  );
}
