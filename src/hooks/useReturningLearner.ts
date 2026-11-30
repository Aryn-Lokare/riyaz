"use client";

import { useEffect, useRef } from "react";

/**
 * Mocked hook – wire to real persistence (localStorage / Supabase) later.
 * Returns returning-learner state if we detect a previous session cookie/key.
 */
export interface ReturningLearner {
  isReturning: boolean;
  lastAct?: string;         // e.g. "Locked out the main supply"
  nextBadge?: string;       // e.g. "Competent"
  badgeProgress?: number;   // 0-1
  streakDays?: number;
}

export function useReturningLearner(): ReturningLearner {
  // TODO: replace with real check against localStorage / Supabase session
  const key = "riyaz_last_session";

  if (typeof window === "undefined") {
    return { isReturning: false };
  }

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { isReturning: false };
    const data = JSON.parse(raw) as Partial<ReturningLearner>;
    return { isReturning: true, ...data };
  } catch {
    return { isReturning: false };
  }
}

/** Call this from the play page to persist progress. */
export function saveSession(partial: Partial<ReturningLearner>) {
  if (typeof window === "undefined") return;
  try {
    const key = "riyaz_last_session";
    const existing = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<ReturningLearner>;
    localStorage.setItem(key, JSON.stringify({ ...existing, ...partial }));
  } catch {
    // fail silently
  }
}
