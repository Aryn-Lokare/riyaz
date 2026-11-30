"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setDone(true);
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1200);
    } catch {
      setError("Unable to update password. Please request a new reset link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[520px] h-[360px] rounded-full opacity-[0.08] blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, #6a4cf5 0%, #d44df0 50%, transparent 75%)",
        }}
      />

      <div className="relative w-full max-w-md">
        <div className="flex justify-center mb-8">
          <Link href="/" aria-label="Riyaz home">
            <img
              src="/logo.svg"
              alt="Riyaz"
              width={318}
              height={170}
              className="h-11 w-auto brightness-0 invert"
            />
          </Link>
        </div>

        <div className="card-floating rounded-[var(--r-xl)] border border-[var(--hairline)] bg-[var(--surface-1)] p-6 sm:p-8">
          <h1 className="text-display-md text-[var(--ink)]">
            Set a new password
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Choose a strong password of at least 8 characters for your Riyaz account.
          </p>

          {done ? (
            <div className="mt-6 rounded-[var(--r-md)] border border-[rgba(34,197,94,0.25)] bg-[rgba(34,197,94,0.1)] p-4 text-sm text-[var(--success)]">
              Password updated. Redirecting to your dashboard…
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="new-password" className="block text-xs font-medium text-[var(--ink-muted)] mb-1.5">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--hairline)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
                />
              </div>

              <div>
                <label htmlFor="confirm-password" className="block text-xs font-medium text-[var(--ink-muted)] mb-1.5">
                  Confirm password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat your password"
                  className="w-full rounded-[var(--r-md)] bg-[var(--canvas)] border border-[var(--hairline)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-blue)] min-h-[44px]"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs text-[var(--grad-coral)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full justify-center"
              >
                {loading ? "Updating…" : "Update password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
