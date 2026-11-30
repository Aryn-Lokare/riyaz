import type { DialogueLang } from "../dialogue/types";
import type { ActName } from "../machine/types";
import { getScenarioSpec } from "../../scenarios/registry";
import { matchUtterance } from "./matcher";
import {
  ACTION_BY_ID,
  getActFromSnapshot,
  getStateKeyFromSnapshot,
  validActions,
  validateActionParameters,
  type ActionDefinition,
  type ActionId,
  type ActionRisk,
  type BlackoutSnapshot,
} from "./actions";
import {
  ActionEmbeddingIndex,
  DEFAULT_EMBEDDING_HIGH,
  DEFAULT_EMBEDDING_MARGIN,
  sharedEmbeddingIndex,
  type EmbeddingMatch,
  type EmbeddingSearchResult,
} from "./embeddings";

export const EMBEDDING_BUDGET_MS = 100;
export const DEFAULT_LLM_TIMEOUT_MS = 4000;
export const ACCEPT_CONFIDENCE = 0.8;
export const CONFIRM_MIN_CONFIDENCE = 0.5;
export const HIGH_RISK_AUTO_CONFIDENCE = 0.95;

export type ResolutionPath =
  | "cache"
  | "embedding"
  | "llm"
  | "fallback_embedding"
  | "none";

export type ResolvedActionStep = {
  id: ActionId;
  description: string;
  risk: ActionRisk;
  parameters?: Record<string, string>;
  confidence: number;
  needsConfirm: boolean;
};

export type ResolverTimings = {
  embeddingMs: number;
  llmMs: number;
  totalMs: number;
  budgetExceeded: boolean;
};

export type SimulationFlags = {
  llmDown?: boolean;
  networkDown?: boolean;
  embeddingUnavailable?: boolean;
};

export type LlmInterpretInput = {
  transcript: string;
  lang: DialogueLang;
  stage: string;
  validActions: Array<{
    id: ActionId;
    description: string;
    risk: ActionRisk;
    parameters?: Record<string, readonly string[]>;
  }>;
  timeoutMs: number;
};

export type LlmInterpretOutput = {
  actions: Array<{
    id: string;
    parameters?: Record<string, string>;
    confidence: number;
  }>;
  needsClarification: boolean;
  clarificationQuestion?: string;
  llmMs?: number;
  error?: string;
};

export type LlmClient = (
  input: LlmInterpretInput
) => Promise<LlmInterpretOutput>;

export type ResolveUtteranceResult = {
  status: "resolved" | "confirm" | "none";
  executeSteps: ResolvedActionStep[];
  confirmStep: ResolvedActionStep | null;
  remainingSteps: ResolvedActionStep[];
  path: ResolutionPath;
  timings: ResolverTimings;
  stage: string;
  stateKey: string;
  validActionIds: ActionId[];
  embeddingScores: EmbeddingMatch[];
  negated: boolean;
  clarificationQuestion?: string;
  fallbackNotice?: string;
  cacheHit: boolean;
};

export type ResolveUtteranceOptions = {
  highThreshold?: number;
  marginThreshold?: number;
  llmTimeoutMs?: number;
  embeddingIndex?: ActionEmbeddingIndex;
  llmClient?: LlmClient;
  cache?: Map<string, ResolveUtteranceResult>;
  bypassCache?: boolean;
  pendingConfirmActive?: boolean;
  simulation?: SimulationFlags;
};

const NEGATION_PATTERN =
  /(?:\b(?:don't|dont|do not|not|never|shouldn't|should not|mustn't|must not|won't|will not|can't|cannot|avoid|mat|nahi|nahin|mana)\b|मत|नहीं|नही|मना)/i;

const NON_NEGATION_CHECK_PATTERN =
  /\b(?:toh?|to)\s+nahi\s+hai\b|\bhai\s+ya\s+nahi\b|तो\s+नहीं\s+है/gi;

const PURE_CONFIRM_NO_PATTERN =
  /^(?:no|nope|nah|na|naa|nai|nahi|nahin|cancel|stop|mat|mat karo|rehne do|galat|नहीं|नही|ना|मत करो)$/i;

const MULTI_CLAUSE_PATTERN =
  /(?:\b(?:and|then|aur|phir)\b|,)/i;

/** Detect whether an utterance contains a negation cue blocking action execution. */
export function hasNegationCue(raw: string): boolean {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[?!.]/g, "")
    .replace(NON_NEGATION_CHECK_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return false;
  if (PURE_CONFIRM_NO_PATTERN.test(cleaned)) return true;
  if (/^no\s+/.test(cleaned)) return true;
  return NEGATION_PATTERN.test(cleaned);
}

/** Check if an utterance looks like a pure confirmation word ("yes"/"no") when a prompt is open. */
export function isPureConfirmationReply(raw: string): "YES" | "NO" | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[?!.,।"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;

  const yesWords = new Set([
    "yes",
    "yeah",
    "yea",
    "yep",
    "yup",
    "ok",
    "okay",
    "sure",
    "confirm",
    "correct",
    "haan",
    "han",
    "haanji",
    "hanji",
    "ji",
    "ji haan",
    "theek hai",
    "thik hai",
    "sahi",
    "हाँ",
    "हां",
    "जी",
    "जी हाँ",
  ]);
  const noWords = new Set([
    "no",
    "nope",
    "nah",
    "na",
    "nahi",
    "nahin",
    "cancel",
    "stop",
    "mat karo",
    "rehne do",
    "wrong",
    "नहीं",
    "नही",
    "ना",
    "मत करो",
  ]);
  if (noWords.has(cleaned)) return "NO";
  if (yesWords.has(cleaned)) return "YES";
  return null;
}

export function normalizeCacheTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[?!.,'"।]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function defaultHttpLlmClient(
  input: LlmInterpretInput
): Promise<LlmInterpretOutput> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs);
  const t0 = performance.now();

  try {
    const res = await fetch("/api/interpret", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        transcript: input.transcript,
        lang: input.lang,
        stage: input.stage,
        validActions: input.validActions,
        timeoutMs: input.timeoutMs,
      }),
    });

    if (!res.ok) {
      return {
        actions: [],
        needsClarification: false,
        llmMs: Math.round(performance.now() - t0),
        error: `HTTP_${res.status}`,
      };
    }

    const data = (await res.json()) as LlmInterpretOutput;
    return {
      actions: Array.isArray(data.actions) ? data.actions : [],
      needsClarification: Boolean(data.needsClarification),
      clarificationQuestion: data.clarificationQuestion,
      llmMs:
        typeof data.llmMs === "number"
          ? data.llmMs
          : Math.round(performance.now() - t0),
      error: data.error,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.includes("abort"));
    return {
      actions: [],
      needsClarification: false,
      llmMs: Math.round(performance.now() - t0),
      error: isAbort ? "LLM_TIMEOUT" : "LLM_NETWORK_ERROR",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export const sessionResolutionCache = new Map<string, ResolveUtteranceResult>();

function applySafetyGates(
  candidates: Array<{
    id: string;
    parameters?: Record<string, string>;
    confidence: number;
    forceConfirm?: boolean;
  }>,
  allowedMap: Map<ActionId, ActionDefinition>,
  negated: boolean,
  pendingConfirmActive: boolean
): {
  status: "resolved" | "confirm" | "none";
  executeSteps: ResolvedActionStep[];
  confirmStep: ResolvedActionStep | null;
  remainingSteps: ResolvedActionStep[];
} {
  const gatedSteps: ResolvedActionStep[] = [];

  for (const item of candidates) {
    const def = allowedMap.get(item.id as ActionId);
    if (!def) continue;

    const validatedParams = validateActionParameters(def, item.parameters);
    if (validatedParams === null) continue;

    const conf = Math.max(0, Math.min(1, item.confidence));
    if (conf < CONFIRM_MIN_CONFIDENCE) continue;

    // Negated utterances must never resolve to a positive gameplay action.
    if (
      negated &&
      !(pendingConfirmActive && def.id === "NO") &&
      def.id !== "HELP" &&
      def.id !== "REPEAT"
    ) {
      continue;
    }

    const needsConfirm =
      Boolean(item.forceConfirm) ||
      (def.risk === "high"
        ? conf < HIGH_RISK_AUTO_CONFIDENCE
        : conf < ACCEPT_CONFIDENCE);

    gatedSteps.push({
      id: def.id,
      description: def.description,
      risk: def.risk,
      parameters:
        Object.keys(validatedParams).length > 0 ? validatedParams : undefined,
      confidence: conf,
      needsConfirm,
    });
  }

  if (gatedSteps.length === 0) {
    return {
      status: "none",
      executeSteps: [],
      confirmStep: null,
      remainingSteps: [],
    };
  }

  // Execute steps in order up to the first step requiring confirmation.
  const confirmIdx = gatedSteps.findIndex((s) => s.needsConfirm);
  if (confirmIdx === -1) {
    return {
      status: "resolved",
      executeSteps: gatedSteps,
      confirmStep: null,
      remainingSteps: [],
    };
  }

  return {
    status: "confirm",
    executeSteps: gatedSteps.slice(0, confirmIdx),
    confirmStep: gatedSteps[confirmIdx],
    remainingSteps: gatedSteps.slice(confirmIdx + 1),
  };
}

let prewarmPromise: Promise<{
  embeddingReady: boolean;
  llmReady: boolean;
  durationMs: number;
}> | null = null;

/**
 * Pre-warm the embedding model, cache all action vectors, and ping /api/interpret
 * so the first player command stays within latency budget.
 */
export function prewarmResolver(
  embeddingIndex: ActionEmbeddingIndex = sharedEmbeddingIndex
): Promise<{
  embeddingReady: boolean;
  llmReady: boolean;
  durationMs: number;
}> {
  if (prewarmPromise) return prewarmPromise;
  prewarmPromise = (async () => {
    const t0 = performance.now();
    const [embResult, llmResult] = await Promise.allSettled([
      embeddingIndex.prewarm(),
      fetch("/api/interpret", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ warmup: true }),
      }),
    ]);

    return {
      embeddingReady: embResult.status === "fulfilled",
      llmReady: llmResult.status === "fulfilled" && llmResult.value.ok,
      durationMs: Math.round(performance.now() - t0),
    };
  })();
  return prewarmPromise;
}

export function resetPrewarmForTests(): void {
  prewarmPromise = null;
}

function logBudgetWarning(path: ResolutionPath, timings: ResolverTimings): void {
  if (path === "embedding" && timings.embeddingMs > EMBEDDING_BUDGET_MS) {
    console.warn(
      `[VoiceResolver] Embedding latency budget exceeded: ${timings.embeddingMs}ms > ${EMBEDDING_BUDGET_MS}ms`
    );
  }
  if (path === "llm" && timings.totalMs > DEFAULT_LLM_TIMEOUT_MS) {
    console.warn(
      `[VoiceResolver] LLM latency budget exceeded: ${timings.totalMs}ms > ${DEFAULT_LLM_TIMEOUT_MS}ms`
    );
  }
}

/**
 * State-aware, non-hardcoded utterance resolver:
 * 1) Cache lookup
 * 2) Multilingual embedding fast path
 * 3) Strict-JSON /api/interpret LLM path
 * 4) Safety gates (confidence bands, high-risk >= 0.95, negation, multi-action) & fallbacks
 */
export async function resolveUtterance(
  transcript: string,
  lang: DialogueLang,
  snapshot: BlackoutSnapshot,
  options: ResolveUtteranceOptions = {}
): Promise<ResolveUtteranceResult> {
  const totalStart = performance.now();
  const stage = getActFromSnapshot(snapshot);
  const stateKey = getStateKeyFromSnapshot(snapshot);
  const allowedActions = validActions(snapshot);
  const allowedMap = new Map(allowedActions.map((a) => [a.id, a]));
  const validActionIds = allowedActions.map((a) => a.id);

  const highThreshold = options.highThreshold ?? DEFAULT_EMBEDDING_HIGH;
  const marginThreshold = options.marginThreshold ?? DEFAULT_EMBEDDING_MARGIN;
  const llmTimeoutMs = options.llmTimeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;
  const embeddingIndex = options.embeddingIndex ?? sharedEmbeddingIndex;
  const llmClient = options.llmClient ?? defaultHttpLlmClient;
  const cache = options.cache ?? sessionResolutionCache;
  const simulation = options.simulation ?? {};
  const pendingConfirmActive = Boolean(options.pendingConfirmActive);

  const normalized = normalizeCacheTranscript(transcript);
  if (!normalized) {
    return {
      status: "none",
      executeSteps: [],
      confirmStep: null,
      remainingSteps: [],
      path: "none",
      timings: {
        embeddingMs: 0,
        llmMs: 0,
        totalMs: Math.round(performance.now() - totalStart),
        budgetExceeded: false,
      },
      stage,
      stateKey,
      validActionIds,
      embeddingScores: [],
      negated: false,
      cacheHit: false,
    };
  }

  const cacheKey = `${stateKey}::${lang}::${pendingConfirmActive ? "confirm" : "normal"}::${normalized}`;
  const isSimulatingFailure = Boolean(
    simulation.llmDown || simulation.networkDown || simulation.embeddingUnavailable
  );

  // 1. Cache check
  if (!options.bypassCache && !isSimulatingFailure) {
    const cached = cache.get(cacheKey);
    if (cached) {
      const totalMs = Math.round(performance.now() - totalStart);
      return {
        ...cached,
        path: "cache",
        cacheHit: true,
        timings: {
          embeddingMs: 0,
          llmMs: 0,
          totalMs,
          budgetExceeded: false,
        },
      };
    }
  }

  // Handle pure confirmation replies deterministically when a prompt is open
  if (pendingConfirmActive) {
    const reply = isPureConfirmationReply(transcript);
    if (reply === "YES" || reply === "NO") {
      const def = ACTION_BY_ID[reply];
      const gated = applySafetyGates(
        [{ id: def.id, confidence: 0.98 }],
        allowedMap,
        reply === "NO",
        true
      );
      const totalMs = Math.round(performance.now() - totalStart);
      const result: ResolveUtteranceResult = {
        ...gated,
        path: "cache",
        timings: {
          embeddingMs: 0,
          llmMs: 0,
          totalMs,
          budgetExceeded: false,
        },
        stage,
        stateKey,
        validActionIds,
        embeddingScores: [],
        negated: reply === "NO",
        cacheHit: false,
      };
      if (!isSimulatingFailure) cache.set(cacheKey, result);
      return result;
    }
  }

  const negated = hasNegationCue(transcript);
  const isMultiClause = MULTI_CLAUSE_PATTERN.test(transcript);
  const embeddingAllowedActions = pendingConfirmActive
    ? allowedActions
    : allowedActions.filter((a) => a.id !== "YES" && a.id !== "NO");

  let embeddingMs = 0;
  let embeddingFailed = Boolean(simulation.embeddingUnavailable);
  let embeddingResult: EmbeddingSearchResult | null = null;

  // 2. Embedding fast path (skip accept on multi-clause or negated utterances)
  if (!embeddingFailed) {
    try {
      embeddingResult = await embeddingIndex.search(
        transcript,
        embeddingAllowedActions,
        {
          highThreshold,
          marginThreshold,
          skipAccept: negated || isMultiClause,
        }
      );
      embeddingMs = embeddingResult.embeddingMs;

      if (embeddingResult.accepted && embeddingResult.top) {
        const gated = applySafetyGates(
          [
            {
              id: embeddingResult.top.id,
              parameters: embeddingResult.top.parameters,
              confidence: embeddingResult.top.confidence,
            },
          ],
          allowedMap,
          negated,
          pendingConfirmActive
        );
        const totalMs = Math.round(performance.now() - totalStart);
        const timings: ResolverTimings = {
          embeddingMs,
          llmMs: 0,
          totalMs,
          budgetExceeded: embeddingMs > EMBEDDING_BUDGET_MS,
        };
        logBudgetWarning("embedding", timings);

        const result: ResolveUtteranceResult = {
          ...gated,
          path: "embedding",
          timings,
          stage,
          stateKey,
          validActionIds,
          embeddingScores: embeddingResult.ranked.slice(0, 5),
          negated,
          cacheHit: false,
        };
        if (!isSimulatingFailure) cache.set(cacheKey, result);
        return result;
      }
    } catch {
      embeddingFailed = true;
    }
  }

  // 3. LLM path (skipped when simulating LLM down or network down)
  let llmMs = 0;
  let llmFailed = Boolean(simulation.llmDown || simulation.networkDown);
  let llmOutput: LlmInterpretOutput | null = null;

  if (!llmFailed) {
    const llmStart = performance.now();
    llmOutput = await llmClient({
      transcript,
      lang,
      stage: stateKey,
      validActions: allowedActions.map((a) => ({
        id: a.id,
        description: a.description,
        risk: a.risk,
        parameters: a.parameters,
      })),
      timeoutMs: llmTimeoutMs,
    });
    llmMs = llmOutput.llmMs ?? Math.round(performance.now() - llmStart);

    if (llmOutput.error) {
      llmFailed = true;
    } else {
      const gated = applySafetyGates(
        llmOutput.actions,
        allowedMap,
        negated,
        pendingConfirmActive
      );
      const totalMs = Math.round(performance.now() - totalStart);
      const timings: ResolverTimings = {
        embeddingMs,
        llmMs,
        totalMs,
        budgetExceeded: totalMs > llmTimeoutMs,
      };
      logBudgetWarning("llm", timings);

      const result: ResolveUtteranceResult = {
        ...gated,
        path: gated.status === "none" ? "none" : "llm",
        timings,
        stage,
        stateKey,
        validActionIds,
        embeddingScores: embeddingResult?.ranked.slice(0, 5) ?? [],
        negated,
        clarificationQuestion: llmOutput.clarificationQuestion,
        cacheHit: false,
      };
      if (!isSimulatingFailure && gated.status !== "none") {
        cache.set(cacheKey, result);
      }
      return result;
    }
  }

  // 4. Fallback when LLM fails / times out / network is down
  if (!negated && !embeddingFailed && embeddingResult) {
    // Support multi-clause offline splitting when LLM is unavailable
    if (isMultiClause) {
      const clauses = transcript
        .split(MULTI_CLAUSE_PATTERN)
        .map((c) => c.trim())
        .filter(Boolean);
      const clauseCandidates: Array<{
        id: string;
        parameters?: Record<string, string>;
        confidence: number;
        forceConfirm?: boolean;
      }> = [];
      for (const clause of clauses) {
        if (hasNegationCue(clause)) continue;
        const sub = await embeddingIndex.search(
          clause,
          embeddingAllowedActions,
          {
            highThreshold,
            marginThreshold,
          }
        );
        embeddingMs += sub.embeddingMs;
        if (sub.top && sub.top.confidence >= CONFIRM_MIN_CONFIDENCE) {
          clauseCandidates.push({
            id: sub.top.id,
            parameters: sub.top.parameters,
            confidence: sub.top.confidence,
            forceConfirm: !sub.accepted,
          });
        }
      }
      if (clauseCandidates.length > 0) {
        const gated = applySafetyGates(
          clauseCandidates,
          allowedMap,
          false,
          pendingConfirmActive
        );
        if (gated.status !== "none") {
          const totalMs = Math.round(performance.now() - totalStart);
          return {
            ...gated,
            path: "fallback_embedding",
            timings: {
              embeddingMs,
              llmMs,
              totalMs,
              budgetExceeded: false,
            },
            stage,
            stateKey,
            validActionIds,
            embeddingScores: embeddingResult.ranked.slice(0, 5),
            negated,
            fallbackNotice: simulation.networkDown
              ? "Offline mode: resolved using local embeddings."
              : "LLM unavailable: resolved using local embeddings.",
            cacheHit: false,
          };
        }
      }
    }

    if (
      embeddingResult.top &&
      embeddingResult.top.confidence >= CONFIRM_MIN_CONFIDENCE
    ) {
      const gated = applySafetyGates(
        [
          {
            id: embeddingResult.top.id,
            parameters: embeddingResult.top.parameters,
            confidence: embeddingResult.top.confidence,
            forceConfirm: true,
          },
        ],
        allowedMap,
        negated,
        pendingConfirmActive
      );
      if (gated.status !== "none") {
        const totalMs = Math.round(performance.now() - totalStart);
        return {
          ...gated,
          path: "fallback_embedding",
          timings: {
            embeddingMs,
            llmMs,
            totalMs,
            budgetExceeded: false,
          },
          stage,
          stateKey,
          validActionIds,
          embeddingScores: embeddingResult.ranked.slice(0, 5),
          negated,
          fallbackNotice: simulation.networkDown
            ? "Offline mode: please confirm suggested action or use tap chips."
            : "LLM unavailable: please confirm suggested action or use tap chips.",
          cacheHit: false,
        };
      }
    }
  }

  // 4b. Deterministic phrase-catalog safety net (catches exact trade greetings/phrases)
  if (!negated && !simulation.llmDown && !simulation.networkDown) {
    const scenario = getScenarioSpec();
    const decisions = matchUtterance(transcript, stage as ActName);
    const catalogCandidates: Array<{
      id: string;
      parameters?: Record<string, string>;
      confidence: number;
    }> = [];
    for (const d of decisions) {
      if (d.status === "matched" || d.status === "confirm") {
        const mapped = scenario.intentAliases[d.intent] ?? { id: d.intent };
        if (allowedMap.has(mapped.id as ActionId)) {
          catalogCandidates.push({
            id: mapped.id,
            ...(mapped.parameters ? { parameters: mapped.parameters } : {}),
            confidence: Math.max(0.85, d.confidence),
          });
        }
      }
    }
    if (catalogCandidates.length > 0) {
      const gated = applySafetyGates(
        catalogCandidates,
        allowedMap,
        false,
        pendingConfirmActive
      );
      if (gated.status !== "none") {
        const totalMs = Math.round(performance.now() - totalStart);
        return {
          ...gated,
          path: "cache",
          timings: {
            embeddingMs,
            llmMs,
            totalMs,
            budgetExceeded: false,
          },
          stage,
          stateKey,
          validActionIds,
          embeddingScores: embeddingResult?.ranked.slice(0, 5) ?? [],
          negated,
          cacheHit: false,
        };
      }
    }
  }

  // Final fallback: tap chips only
  const totalMs = Math.round(performance.now() - totalStart);
  const notice = embeddingFailed && llmFailed
    ? "Voice models unavailable. Use tap chips or All Actions below."
    : llmFailed
    ? "Could not reach voice interpreter. Try rephrasing or use tap chips below."
    : undefined;

  return {
    status: "none",
    executeSteps: [],
    confirmStep: null,
    remainingSteps: [],
    path: "none",
    timings: {
      embeddingMs,
      llmMs,
      totalMs,
      budgetExceeded: llmMs > llmTimeoutMs || embeddingMs > EMBEDDING_BUDGET_MS,
    },
    stage,
    stateKey,
    validActionIds,
    embeddingScores: embeddingResult?.ranked.slice(0, 5) ?? [],
    negated,
    fallbackNotice: notice,
    cacheHit: false,
  };
}
