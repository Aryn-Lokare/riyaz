import { NextResponse } from "next/server";

export type ValidActionInput = {
  id: string;
  description: string;
  risk?: string;
  parameters?: Record<string, readonly string[]>;
};

export type InterpretRequestBody = {
  transcript?: string;
  lang?: "en" | "hi";
  stage?: string;
  validActions?: ValidActionInput[];
  warmup?: boolean;
  timeoutMs?: number;
};

export type InterpretedAction = {
  id: string;
  parameters?: Record<string, string>;
  confidence: number;
};

export type InterpretResponseBody = {
  actions: InterpretedAction[];
  needsClarification: boolean;
  clarificationQuestion?: string;
  llmMs?: number;
  provider?: string;
  error?: string;
};

const SYSTEM_PROMPT = `Map the electrician trainee's English, Hindi, or Hinglish speech to valid game actions in spoken order.
Reply ONLY with strict JSON: {"actions":[{"id":string,"parameters"?:object,"confidence":number}],"needsClarification":boolean,"clarificationQuestion"?:string}.
Rules:
- Only use action IDs and parameter enum values from validActions.
- Never invent IDs or parameter values.
- If a command is negated (e.g. "don't", "do not", "not", "mat", "nahi" blocking an action), do NOT emit that action; return actions: [] and needsClarification: true.
- If unsure or out-of-stage, return actions: [] with needsClarification: true.`;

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

async function callGroq(
  apiKey: string,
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
        { role: "system", content: SYSTEM_PROMPT },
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
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return data.content?.find((c) => c.type === "text")?.text ?? null;
}

export async function POST(req: Request) {
  const t0 = performance.now();

  try {
    const body = (await req.json()) as InterpretRequestBody;

    if (body.warmup) {
      return NextResponse.json({
        actions: [],
        needsClarification: false,
        llmMs: Math.round(performance.now() - t0),
        provider: "warmup",
      } satisfies InterpretResponseBody);
    }

    const transcript = (body.transcript ?? "").trim();
    const stage = body.stage ?? "unknown";
    const lang = body.lang === "hi" ? "hi" : "en";
    const validActions = Array.isArray(body.validActions)
      ? body.validActions
      : [];

    if (!transcript || validActions.length === 0) {
      return NextResponse.json({
        actions: [],
        needsClarification: false,
        llmMs: Math.round(performance.now() - t0),
      } satisfies InterpretResponseBody);
    }

    const groqKey = process.env.GROQ_API_KEY;
    const anthropicKey = process.env.ANTHROPIC_API_KEY;

    if (!groqKey && !anthropicKey) {
      return NextResponse.json(
        {
          actions: [],
          needsClarification: false,
          llmMs: Math.round(performance.now() - t0),
          error: "LLM_NOT_CONFIGURED",
        } satisfies InterpretResponseBody,
        { status: 503 }
      );
    }

    const timeoutMs = Math.min(
      5000,
      Math.max(200, typeof body.timeoutMs === "number" ? body.timeoutMs : 1500)
    );
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const compactActions = validActions.map((a) =>
      a.parameters
        ? { id: a.id, description: a.description, parameters: a.parameters }
        : { id: a.id, description: a.description }
    );
    const userPrompt = JSON.stringify({
      stage,
      lang,
      transcript,
      validActions: compactActions,
    });

    try {
      const provider = groqKey ? "groq" : "anthropic";
      const rawText = groqKey
        ? await callGroq(groqKey, userPrompt, controller.signal)
        : await callAnthropic(anthropicKey!, userPrompt, controller.signal);

      if (!rawText) {
        return NextResponse.json(
          {
            actions: [],
            needsClarification: false,
            llmMs: Math.round(performance.now() - t0),
            provider,
            error: "LLM_UPSTREAM_FAILED",
          } satisfies InterpretResponseBody,
          { status: 502 }
        );
      }

      const parsed = extractJsonObject(rawText);
      const validated = validateModelOutput(parsed, validActions);

      return NextResponse.json({
        ...validated,
        llmMs: Math.round(performance.now() - t0),
        provider,
      } satisfies InterpretResponseBody);
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("abort"));
      return NextResponse.json(
        {
          actions: [],
          needsClarification: false,
          llmMs: Math.round(performance.now() - t0),
          error: isAbort ? "LLM_TIMEOUT" : "LLM_ERROR",
        } satisfies InterpretResponseBody,
        { status: isAbort ? 504 : 502 }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json(
      {
        actions: [],
        needsClarification: false,
        llmMs: Math.round(performance.now() - t0),
        error: "INVALID_REQUEST",
      } satisfies InterpretResponseBody,
      { status: 400 }
    );
  }
}
