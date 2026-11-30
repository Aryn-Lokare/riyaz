import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";

export type SkillScores = {
  safety: number;
  order: number;
  diagnosis: number;
  comms: number;
};

export type BadgeRank = "Safety Aware" | "Competent" | "Job Ready";

export type GamificationState = {
  xp: number;
  streakDays: number;
  streakFreezes: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  runsCompleted: number;
  bestScore: number;
  bestBadge: BadgeRank | null;
  bestScores: SkillScores;
  pureVoiceEarned: boolean;
  dailyDrillCompletedDate: string | null;
  lastMistakes: string[];
};

const STORAGE_KEY = "riyaz_gamification_v1";

const BADGE_ORDER: Record<BadgeRank, number> = {
  "Safety Aware": 1,
  Competent: 2,
  "Job Ready": 3,
};

export const DEFAULT_GAMIFICATION: GamificationState = {
  xp: 0,
  streakDays: 0,
  streakFreezes: 1,
  lastActiveDate: null,
  runsCompleted: 0,
  bestScore: 0,
  bestBadge: null,
  bestScores: { safety: 0, order: 0, diagnosis: 0, comms: 0 },
  pureVoiceEarned: false,
  dailyDrillCompletedDate: null,
  lastMistakes: [],
};

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

function applyStreakUpdate(
  state: GamificationState,
  today: string
): Pick<GamificationState, "streakDays" | "streakFreezes" | "lastActiveDate"> {
  if (!state.lastActiveDate) {
    return { streakDays: 1, streakFreezes: state.streakFreezes, lastActiveDate: today };
  }
  const diff = dayDiff(state.lastActiveDate, today);
  if (diff <= 0) {
    return {
      streakDays: Math.max(1, state.streakDays),
      streakFreezes: state.streakFreezes,
      lastActiveDate: today,
    };
  }
  if (diff === 1) {
    const nextStreak = state.streakDays + 1;
    const earnedFreeze = nextStreak % 3 === 0 ? 1 : 0;
    return {
      streakDays: nextStreak,
      streakFreezes: Math.min(2, state.streakFreezes + earnedFreeze),
      lastActiveDate: today,
    };
  }
  if (diff === 2 && state.streakFreezes > 0) {
    // Forgiving 1-day streak freeze
    return {
      streakDays: state.streakDays + 1,
      streakFreezes: state.streakFreezes - 1,
      lastActiveDate: today,
    };
  }
  return { streakDays: 1, streakFreezes: state.streakFreezes, lastActiveDate: today };
}

export function loadLocalGamification(): GamificationState {
  if (typeof window === "undefined") return DEFAULT_GAMIFICATION;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GAMIFICATION;
    const parsed = JSON.parse(raw) as Partial<GamificationState>;
    return {
      ...DEFAULT_GAMIFICATION,
      ...parsed,
      bestScores: {
        ...DEFAULT_GAMIFICATION.bestScores,
        ...(parsed.bestScores ?? {}),
      },
    };
  } catch {
    return DEFAULT_GAMIFICATION;
  }
}

export function mergeGamification(
  local: GamificationState,
  remote?: Partial<GamificationState> | null
): GamificationState {
  if (!remote) return local;
  const r = {
    ...DEFAULT_GAMIFICATION,
    ...remote,
    bestScores: {
      ...DEFAULT_GAMIFICATION.bestScores,
      ...(remote.bestScores ?? {}),
    },
  };

  const pickBadge = (): BadgeRank | null => {
    if (!local.bestBadge) return r.bestBadge;
    if (!r.bestBadge) return local.bestBadge;
    return BADGE_ORDER[local.bestBadge] >= BADGE_ORDER[r.bestBadge]
      ? local.bestBadge
      : r.bestBadge;
  };

  return {
    xp: Math.max(local.xp, r.xp),
    streakDays: Math.max(local.streakDays, r.streakDays),
    streakFreezes: Math.max(local.streakFreezes, r.streakFreezes),
    lastActiveDate:
      (local.lastActiveDate ?? "") >= (r.lastActiveDate ?? "")
        ? local.lastActiveDate
        : r.lastActiveDate,
    runsCompleted: Math.max(local.runsCompleted, r.runsCompleted),
    bestScore: Math.max(local.bestScore, r.bestScore),
    bestBadge: pickBadge(),
    bestScores: {
      safety: Math.max(local.bestScores.safety, r.bestScores.safety),
      order: Math.max(local.bestScores.order, r.bestScores.order),
      diagnosis: Math.max(local.bestScores.diagnosis, r.bestScores.diagnosis),
      comms: Math.max(local.bestScores.comms, r.bestScores.comms),
    },
    pureVoiceEarned: local.pureVoiceEarned || r.pureVoiceEarned,
    dailyDrillCompletedDate:
      (local.dailyDrillCompletedDate ?? "") >= (r.dailyDrillCompletedDate ?? "")
        ? local.dailyDrillCompletedDate
        : r.dailyDrillCompletedDate,
    lastMistakes:
      r.lastMistakes.length > 0 ? r.lastMistakes : local.lastMistakes,
  };
}

async function persistGamification(next: GamificationState): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  if (!isSupabaseConfigured()) return;
  try {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.updateUser({
      data: { gamification: next },
    });
  } catch {
    // non-fatal
  }
}

export async function recordSimulationRun(params: {
  scores: SkillScores;
  weightedScore: number;
  badge: BadgeRank;
  mistakes: string[];
  pureVoice: boolean;
}): Promise<{
  state: GamificationState;
  xpEarned: number;
  isNewBest: boolean;
}> {
  const current = loadLocalGamification();
  const today = getTodayIsoDate();
  const streak = applyStreakUpdate(current, today);

  const baseXp = Math.max(25, Math.round(params.weightedScore));
  const pureVoiceBonus = params.pureVoice ? 40 : 0;
  const xpEarned = baseXp + pureVoiceBonus;
  const isNewBest = params.weightedScore > current.bestScore;

  const nextBadge =
    !current.bestBadge ||
    BADGE_ORDER[params.badge] >= BADGE_ORDER[current.bestBadge]
      ? params.badge
      : current.bestBadge;

  const next: GamificationState = {
    ...current,
    ...streak,
    xp: current.xp + xpEarned,
    runsCompleted: current.runsCompleted + 1,
    bestScore: Math.max(current.bestScore, params.weightedScore),
    bestBadge: nextBadge,
    bestScores: {
      safety: Math.max(current.bestScores.safety, params.scores.safety),
      order: Math.max(current.bestScores.order, params.scores.order),
      diagnosis: Math.max(current.bestScores.diagnosis, params.scores.diagnosis),
      comms: Math.max(current.bestScores.comms, params.scores.comms),
    },
    pureVoiceEarned: current.pureVoiceEarned || params.pureVoice,
    lastMistakes: params.mistakes,
  };

  await persistGamification(next);
  return { state: next, xpEarned, isNewBest };
}

export async function recordDailyDrillCompletion(): Promise<{
  state: GamificationState;
  xpEarned: number;
}> {
  const current = loadLocalGamification();
  const today = getTodayIsoDate();
  if (current.dailyDrillCompletedDate === today) {
    return { state: current, xpEarned: 0 };
  }

  const streak = applyStreakUpdate(current, today);
  const xpEarned = 25;
  const next: GamificationState = {
    ...current,
    ...streak,
    xp: current.xp + xpEarned,
    dailyDrillCompletedDate: today,
  };

  await persistGamification(next);
  return { state: next, xpEarned };
}
