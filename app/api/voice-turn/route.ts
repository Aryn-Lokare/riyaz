import { NextResponse } from "next/server";
import { getScenarioSpec } from "@/src/scenarios/registry";
import { transcribeAudioBuffer } from "@/src/lib/voice/stt";
import {
  interpretTranscript,
  type ValidActionInput,
} from "@/src/lib/voice/interpret";

type VoiceTurnRequestBody = {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  lang?: "en" | "hi";
  spokenLanguages?: string[];
  stage?: string;
  scenarioId?: string;
  validActions?: ValidActionInput[];
  timeoutMs?: number;
};

/**
 * Unified single-round-trip voice turn:
 * Audio (or transcript) -> Scenario-aware STT -> Circuit-breaker LLM/Local Intent.
 */
export async function POST(req: Request) {
  const t0 = performance.now();

  try {
    const body = (await req.json()) as VoiceTurnRequestBody;
    const scenario = getScenarioSpec(body.scenarioId);
    const lang = body.lang === "hi" ? "hi" : "en";
    const stage = body.stage ?? "unknown";
    const validActions = Array.isArray(body.validActions)
      ? body.validActions
      : [];

    let transcript = (body.transcript ?? "").trim();
    let sttMs = 0;
    let sttProvider = "client";

    if (!transcript && body.audioBase64) {
      const stt = await transcribeAudioBuffer({
        audioBase64: body.audioBase64.trim(),
        mimeType: body.mimeType ?? "audio/wav",
        lang,
        appName: scenario.title,
        vocabulary: scenario.sttVocabulary,
      });
      transcript = stt.text;
      sttMs = stt.sttMs;
      sttProvider = stt.provider;

      if (!transcript) {
        return NextResponse.json({
          transcript: "",
          actions: [],
          needsClarification: true,
          clarificationQuestion:
            "Could not hear clearly. Please speak again or tap an option below.",
          timings: {
            sttMs,
            llmMs: 0,
            totalMs: Math.round(performance.now() - t0),
          },
          sttProvider,
          intentProvider: "none",
          fallbackToBrowserStt: stt.fallbackToBrowserStt,
        });
      }
    }

    const interpreted = await interpretTranscript({
      transcript,
      stage,
      lang,
      spokenLanguages: Array.isArray(body.spokenLanguages)
        ? body.spokenLanguages
        : undefined,
      scenarioId: scenario.id,
      validActions,
      timeoutMs: body.timeoutMs,
    });

    return NextResponse.json({
      transcript,
      actions: interpreted.actions,
      needsClarification: interpreted.needsClarification,
      clarificationQuestion: interpreted.clarificationQuestion,
      timings: {
        sttMs,
        llmMs: interpreted.llmMs,
        totalMs: Math.round(performance.now() - t0),
      },
      sttProvider,
      intentProvider: interpreted.provider,
    });
  } catch {
    return NextResponse.json(
      {
        transcript: "",
        actions: [],
        needsClarification: true,
        clarificationQuestion: "Please try again or tap an option below.",
        timings: { sttMs: 0, llmMs: 0, totalMs: Math.round(performance.now() - t0) },
      },
      { status: 400 }
    );
  }
}
