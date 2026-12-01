"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import { getSafeNextPath } from "@/src/lib/auth/safeRedirect";
import { startDemoSession } from "@/src/lib/auth/demoSession";

type AuthMode = "signin" | "signup" | "forgot";

function AuthFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"), "/dashboard");
  const urlError = searchParams.get("error");

  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState(
    urlError ? "Authentication could not be completed. Please try again." : ""
  );
  const [notice, setNotice] = useState("");

  const configured = isSupabaseConfigured();

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  function handleDemoLogin() {
    startDemoSession();
    router.push(nextPath);
    router.refresh();
  }

  async function handleGoogleLogin() {
    setError("");
    setNotice("");
    if (!configured) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    setOauthLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath
      )}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { access_type: "offline", prompt: "select_account" },
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setOauthLoading(false);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setOauthLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!configured) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    const supabase = createSupabaseBrowserClient();
    setLoading(true);

    try {
      if (mode === "forgot") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          {
            redirectTo: `${window.location.origin}/auth/reset-password`,
          }
        );
        if (resetErr) {
          setError(resetErr.message);
          return;
        }
        // Generic message prevents email enumeration
        setNotice(
          "If an account exists for that email, we sent a password reset link. Check your inbox."
        );
        return;
      }

      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }

      if (mode === "signup") {
        if (!fullName.trim()) {
          setError("Please enter your name.");
          return;
        }

        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
            data: {
              full_name: fullName.trim(),
              onboarding_completed: false,
            },
          },
        });

        if (signUpErr) {
          setError(signUpErr.message);
          return;
        }

        if (data.session) {
          router.push("/onboarding");
          router.refresh();
          return;
        }

        setNotice(
          "Account created. Check your email to confirm your address before signing in."
        );
        return;
      }

      // Sign in with email & password
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInErr) {
        setError("Invalid email or password.");
        return;
      }

      const onboardingDone = Boolean(
        data.user?.user_metadata?.onboarding_completed
      );
      router.push(onboardingDone ? nextPath : "/onboarding");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Subtle violet-magenta spotlight matching DESIGN-framer.md */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[560px] h-[380px] rounded-full opacity-[0.08] blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, #6a4cf5 0%, #d44df0 50%, transparent 75%)",
        }}
      />

      <div className="relative w-full max-w-md">
        {/* Top logo */}
        <div className="flex justify-center mb-8">
          <Link href="/" aria-label="Back to Riyaz home">
            <img
              src="/logo.svg"
              alt="Riyaz"
              width={318}
              height={170}
              className="h-11 w-auto brightness-0 invert"
            />
          </Link>
        </div>

        {/* Auth card */}
        <div className="card-floating rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 sm:p-8">
          {mode !== "forgot" ? (
            <div
              className="grid grid-cols-2 gap-1 rounded-[var(--r-pill)] bg-[var(--canvas)] p-1 border border-[var(--hairline-soft)] mb-6"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={`rounded-[var(--r-pill)] py-2 text-xs font-medium transition-colors min-h-[38px] ${
                  mode === "signin"
                    ? "bg-[var(--surface-2)] text-[var(--ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`rounded-[var(--r-pill)] py-2 text-xs font-medium transition-colors min-h-[38px] ${
                  mode === "signup"
                    ? "bg-[var(--surface-2)] text-[var(--ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                Create account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="text-xs font-medium text-[var(--accent-blue)] hover:underline mb-4 inline-flex items-center gap-1"
            >
              ← Back to sign in
            </button>
          )}

          <h1 className="text-display-md text-[var(--ink)]">
            {mode === "signin"
              ? "Welcome back"
              : mode === "signup"
              ? "Start practicing"
              : "Reset your password"}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            {mode === "signin"
              ? "Sign in to access your voice simulations and progress."
              : mode === "signup"
              ? "Create a free account to pick your language and start."
              : "Enter your email and we will send you a password reset link."}
          </p>

          {!configured && (
            <div className="mt-4 rounded-[var(--r-md)] border border-[rgba(255,122,61,0.35)] bg-[rgba(255,122,61,0.08)] px-3.5 py-2.5 text-xs text-[var(--grad-orange)]">
              Missing <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
              <code className="font-mono">.env.local</code>. Add it to enable live Supabase auth.
            </div>
          )}

          {/* Google OAuth */}
          {mode !== "forgot" && (
            <>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={oauthLoading || loading}
                className="btn-secondary w-full justify-center mt-6"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                {oauthLoading ? "Connecting to Google…" : "Continue with Google"}
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[var(--hairline)]" />
                <span className="text-[11px] uppercase tracking-widest text-[var(--ink-muted)]">
                  or
                </span>
                <div className="h-px flex-1 bg-[var(--hairline)]" />
              </div>
            </>
          )}

          {/* Email / Password form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[var(--ink-muted)] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aryan Sharma"
                  className="w-full rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--hairline)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[var(--ink-muted)] mb-1.5"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--hairline)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
              />
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[var(--ink-muted)]"
                  >
                    Password
                  </label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs text-[var(--accent-blue)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--hairline)] px-3.5 py-2.5 pr-16 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs text-[var(--grad-coral)]">
                {error}
              </p>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-[var(--r-md)] border border-[rgba(34,197,94,0.25)] bg-[rgba(34,197,94,0.1)] px-3.5 py-2.5 text-xs text-[var(--success)]"
              >
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || oauthLoading}
              className="btn-primary w-full justify-center"
            >
              {loading
                ? "Please wait…"
                : mode === "signin"
                ? "Sign in"
                : mode === "signup"
                ? "Create account"
                : "Send reset link"}
            </button>
          </form>

          {/* Demo user bypass (no login/signup or keys required) */}
          <div className="mt-5 pt-5 border-t border-[var(--hairline-soft)]">
            <button
              type="button"
              onClick={handleDemoLogin}
              className="btn-ghost w-full justify-center text-xs"
            >
              Continue as Demo User (No sign-up needed) →
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--ink-muted)]">
          <Link href="/" className="hover:text-[var(--ink)] transition-colors">
            ← Back to Riyaz
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#090909] flex items-center justify-center text-sm text-[#999999]">
          Loading…
        </div>
      }
    >
      <AuthFormInner />
    </Suspense>
  );
}
