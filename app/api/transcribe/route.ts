import { NextResponse } from "next/server";
import { getScenarioSpec } from "@/src/scenarios/registry";
import { transcribeAudioBuffer } from "@/src/lib/voice/stt";

type TranscribeJsonBody = {
  audioBase64?: string;
  mimeType?: string;
  lang?: string;
  scenarioId?: string;
  vocabulary?: string[];
};

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let audioBase64 = "";
    let mimeType = "audio/wav";
    let lang = "en";
    let scenarioId: string | undefined;
    let customVocabulary: string[] | undefined;

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as TranscribeJsonBody;
      audioBase64 = (body.audioBase64 ?? "").trim();
      mimeType = body.mimeType ?? "audio/wav";
      lang = body.lang === "hi" ? "hi" : "en";
      scenarioId = body.scenarioId;
      customVocabulary = Array.isArray(body.vocabulary)
        ? body.vocabulary
        : undefined;
    } else {
      const formData = await req.formData();
      const audio = formData.get("audio");
      lang = formData.get("lang") === "hi" ? "hi" : "en";
      const rawScenario = formData.get("scenarioId");
      scenarioId = typeof rawScenario === "string" ? rawScenario : undefined;
      if (audio instanceof Blob) {
        mimeType = audio.type || "audio/wav";
        const buf = await audio.arrayBuffer();
        audioBase64 = Buffer.from(buf).toString("base64");
      }
    }

    if (!audioBase64) {
      return NextResponse.json(
        { text: "", fallbackToBrowserStt: true, error: "Missing audio" },
        { status: 400 }
      );
    }

    const scenario = getScenarioSpec(scenarioId);
    const vocabulary =
      customVocabulary && customVocabulary.length > 0
        ? customVocabulary
        : scenario.sttVocabulary;

    const result = await transcribeAudioBuffer({
      audioBase64,
      mimeType,
      lang,
      appName: scenario.title,
      vocabulary,
    });

    return NextResponse.json(result, {
      status: result.fallbackToBrowserStt && result.error === "STT_NOT_CONFIGURED" ? 503 : 200,
    });
  } catch {
    return NextResponse.json(
      { text: "", fallbackToBrowserStt: true },
      { status: 200 }
    );
  }
}
