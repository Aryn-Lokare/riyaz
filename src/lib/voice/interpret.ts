import { matchUtterance } from "@/src/game/intent/matcher";
import type { ActName } from "@/src/game/machine/types";
import { getScenarioSpec } from "@/src/scenarios/registry";
import {
  canUseProvider,
  recordProviderFailure,
  recordProviderSuccess,
} from "./circuitBreaker";

export type ValidActionInput = {
  id: string;
  description: string;
  risk?: string;
  parameters?: Record<string, readonly string[]>;
};

export type InterpretedAction = {
  id: string;
  parameters?: Record<string, string>;
  confidence: number;
};

export type InterpretOutput = {
  actions: InterpretedAction[];
  needsClarification: boolean;
  clarificationQuestion?: string;
  llmMs: number;
  provider: string;
};

function buildSystemPrompt(trade: string, vocabulary: readonly string[]): string {
  const vocabHint =
    vocabulary.length > 0
      ? `Domain terms: ${vocabulary.slice(0, 15).join(", ")}.`
      : "";

  return `Map the ${trade} trainee's speech (English, Hindi, Hinglish, or regional Indian phrasing) to valid simulation actions in spoken order. ${vocabHint}
Reply ONLY with strict JSON: {"actions":[{"id":string,"parameters"?:object,"confidence":number}],"needsClarification":boolean,"clarificationQuestion"?:string}.
Rules:
- Only use action IDs and parameter enum values from validActions.
- Never invent IDs or parameter values.
- If a command is negated (e.g. "don't", "do not", "not", "mat", "nahi" blocking an action), do NOT emit that action; return actions: [] and needsClarification: true.
- If unsure or out-of-stage, return actions: [] with needsClarification: true.`;
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed: unknown = JSON.parse(unfenced);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function validateParameters(
  schema: Record<string, readonly string[]> | undefined,
  rawParams: unknown
): Record<string, string> | null {
  if (!schema) return undefined as unknown as Record<string, string>;
  if (typeof rawParams !== "object" || rawParams === null) return null;

  const paramsObj = rawParams as Record<string, unknown>;
  const cleaned: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(schema)) {
    const val = paramsObj[key];
    if (typeof val !== "string" || !allowed.includes(val)) {
      return null;
    }
    cleaned[key] = val;
  }
  return cleaned;
}

function validateModelOutput(
  parsed: Record<string, unknown> | null,
  validActions: ValidActionInput[]
): {
  actions: InterpretedAction[];
  needsClarification: boolean;
  clarificationQuestion?: string;
} {
  if (!parsed) {
    return { actions: [], needsClarification: false };
  }

  const validMap = new Map(validActions.map((a) => [a.id, a]));
  const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];
  const validated: InterpretedAction[] = [];

  for (const item of rawActions) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id : "";
    const def = validMap.get(id);
    if (!def) continue;

    const rawConf =
      typeof obj.confidence === "number" && Number.isFinite(obj.confidence)
        ? obj.confidence
        : 0.75;
    const confidence = Math.max(0, Math.min(1, rawConf));

    if (def.parameters) {
      const checkedParams = validateParameters(def.parameters, obj.parameters);
      if (!checkedParams) continue;
      validated.push({ id, parameters: checkedParams, confidence });
    } else {
      validated.push({ id, confidence });
    }
  }

  const needsClarification =
    typeof parsed.needsClarification === "boolean"
      ? parsed.needsClarification
      : validated.length === 0;

  const clarificationQuestion =
    typeof parsed.clarificationQuestion === "string" &&
    parsed.clarificationQuestion.trim()
      ? parsed.clarificationQuestion.trim()
      : undefined;

  return {
    actions: validated,
    needsClarification,
    clarificationQuestion,
  };
}

function localFallbackInterpret(
  transcript: string,
  stage: string,
  scenarioId: string | undefined,
  validActions: ValidActionInput[]
): {
  actions: InterpretedAction[];
  needsClarification: boolean;
  clarificationQuestion?: string;
} {
  const scenario = getScenarioSpec(scenarioId);
  const validMap = new Map(validActions.map((a) => [a.id, a]));
  const act = (stage || "call") as ActName;
  const decisions = matchUtterance(transcript, act);
  const matchedActions: InterpretedAction[] = [];

  for (const decision of decisions) {
    if (decision.status === "matched" || decision.status === "confirm") {
      const mapped = scenario.intentAliases[decision.intent] ?? {
        id: decision.intent,
      };
      if (validMap.has(mapped.id)) {
        matchedActions.push({
          id: mapped.id,
          ...(mapped.parameters ? { parameters: mapped.parameters } : {}),
          confidence: Math.max(0.75, decision.confidence),
        });
      }
    }
  }

  if (matchedActions.length > 0) {
    return {
      actions: matchedActions,
      needsClarification: false,
    };
  }

  return {
    actions: [],
    needsClarification: true,
    clarificationQuestion:
      "I didn't catch that clearly. Try rephrasing or tap one of the options below.",
  };
}

async function callGroq(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  signal: AbortSignal
): Promise<string | null> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_INTERPRET_MODEL ?? "openai/gpt-oss-20b",
      temperature: 0,
      max_tokens: 500,
      reasoning_effort: "low",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? null;
}

async function callAnthropic(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  signal: AbortSignal
): Promise<string | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-latest",
      max_tokens: 180,
      temperature: 0,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return data.content?.find((c) => c.type === "text")?.text ?? null;
}

export async function interpretTranscript(params: {
  transcript: string;
  stage: string;
  lang: "en" | "hi";
  spokenLanguages?: string[];
  scenarioId?: string;
  validActions: ValidActionInput[];
  timeoutMs?: number;
}): Promise<InterpretOutput> {
  const t0 = performance.now();
  const transcript = params.transcript.trim();
  if (!transcript || params.validActions.length === 0) {
    return {
      actions: [],
      needsClarification: false,
      llmMs: Math.round(performance.now() - t0),
      provider: "empty",
    };
  }

  const scenario = getScenarioSpec(params.scenarioId);
  const systemPrompt = buildSystemPrompt(scenario.trade, scenario.sttVocabulary);
  const compactActions = params.validActions.map((a) =>
    a.parameters
      ? { id: a.id, description: a.description, parameters: a.parameters }
      : { id: a.id, description: a.description }
  );

  const userPrompt = JSON.stringify({
    stage: params.stage,
    lang: params.lang,
    ...(params.spokenLanguages?.length
      ? { spokenLanguages: params.spokenLanguages }
      : {}),
    transcript,
    validActions: compactActions,
  });

  const timeoutMs = Math.min(5000, Math.max(200, params.timeoutMs ?? 1500));
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();

  if (groqKey && canUseProvider("groq-llm")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const rawText = await callGroq(
        groqKey,
        systemPrompt,
        userPrompt,
        controller.signal
      );
      if (rawText) {
        recordProviderSuccess("groq-llm");
        const parsed = extractJsonObject(rawText);
        const validated = validateModelOutput(parsed, params.validActions);
        return {
          ...validated,
          llmMs: Math.round(performance.now() - t0),
          provider: "groq",
        };
      }
      recordProviderFailure("groq-llm");
    } catch {
      recordProviderFailure("groq-llm");
    } finally {
      clearTimeout(timer);
    }
  }

  if (anthropicKey && canUseProvider("anthropic-llm")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const rawText = await callAnthropic(
        anthropicKey,
        systemPrompt,
        userPrompt,
        controller.signal
      );
      if (rawText) {
        recordProviderSuccess("anthropic-llm");
        const parsed = extractJsonObject(rawText);
        const validated = validateModelOutput(parsed, params.validActions);
        return {
          ...validated,
          llmMs: Math.round(performance.now() - t0),
          provider: "anthropic",
        };
      }
      recordProviderFailure("anthropic-llm");
    } catch {
      recordProviderFailure("anthropic-llm");
    } finally {
      clearTimeout(timer);
    }
  }

  const local = localFallbackInterpret(
    transcript,
    params.stage,
    params.scenarioId,
    params.validActions
  );
  return {
    ...local,
    llmMs: Math.round(performance.now() - t0),
    provider: "local",
  };
}
