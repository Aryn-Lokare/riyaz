import { NextResponse } from "next/server";
import {
  interpretTranscript,
  type InterpretedAction,
  type ValidActionInput,
} from "@/src/lib/voice/interpret";

export type { ValidActionInput, InterpretedAction };

export type InterpretRequestBody = {
  transcript?: string;
  lang?: "en" | "hi";
  spokenLanguages?: string[];
  stage?: string;
  scenarioId?: string;
  validActions?: ValidActionInput[];
  warmup?: boolean;
  timeoutMs?: number;
};

export type InterpretResponseBody = {
  actions: InterpretedAction[];
  needsClarification: boolean;
  clarificationQuestion?: string;
  llmMs?: number;
  provider?: string;
  error?: string;
};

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

    const result = await interpretTranscript({
      transcript: body.transcript ?? "",
      stage: body.stage ?? "unknown",
      lang: body.lang === "hi" ? "hi" : "en",
      spokenLanguages: Array.isArray(body.spokenLanguages)
        ? body.spokenLanguages
        : undefined,
      scenarioId: body.scenarioId,
      validActions: Array.isArray(body.validActions) ? body.validActions : [],
      timeoutMs: body.timeoutMs,
    });

    return NextResponse.json(result satisfies InterpretResponseBody);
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
