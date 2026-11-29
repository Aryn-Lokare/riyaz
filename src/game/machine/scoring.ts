import type { BadgeLevel, SkillScores } from "./types";

export const SCORE_WEIGHTS = {
  safety: 0.4,
  order: 0.25,
  diagnosis: 0.2,
  comms: 0.15,
} as const;

const SAFETY_CRITICAL_MISTAKES = new Set([
  "liveContact",
  "noLockout",
  "skipTest",
]);

/** Clamp an individual skill score to [0, 100]. */
export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Apply a delta to a single skill dimension, clamping to [0, 100]. */
export function adjustSkill(
  score: SkillScores,
  key: keyof SkillScores,
  delta: number
): SkillScores {
  return {
    ...score,
    [key]: clampScore(score[key] + delta),
  };
}

/** Compute the weighted overall score across the four rubric dimensions. */
export function computeWeightedScore(score: SkillScores): number {
  const total =
    score.safety * SCORE_WEIGHTS.safety +
    score.order * SCORE_WEIGHTS.order +
    score.diagnosis * SCORE_WEIGHTS.diagnosis +
    score.comms * SCORE_WEIGHTS.comms;
  return clampScore(total);
}

/**
 * Determine the learner's earned badge level.
 * Any safety-critical mistake caps the badge below "Job Ready".
 */
export function computeBadge(
  score: SkillScores,
  mistakes: string[]
): BadgeLevel {
  const total = computeWeightedScore(score);
  const hasLiveContact = mistakes.includes("liveContact");
  const safetyMistakeCount = mistakes.filter((m) =>
    SAFETY_CRITICAL_MISTAKES.has(m)
  ).length;

  if (hasLiveContact || safetyMistakeCount >= 2 || total < 65) {
    return "Safety Aware";
  }
  if (safetyMistakeCount >= 1 || total < 85) {
    return "Competent";
  }
  return "Job Ready";
}
