import {
  canUseProvider,
  recordProviderFailure,
  recordProviderSuccess,
} from "./circuitBreaker";

const WISPR_FLOW_ENDPOINT =
  process.env.WISPR_FLOW_API_URL ??
  "https://platform-api.wisprflow.ai/api/v1/dash/api";

export type TranscribeResult = {
  text: string;
  provider: "wispr" | "groq-whisper" | "none";
  sttMs: number;
  fallbackToBrowserStt: boolean;
  error?: string;
};

async function callWisprFlow(params: {
  audioBase64: string;
  lang: string;
  appName: string;
  vocabulary: readonly string[];
  apiKey: string;
  signal: AbortSignal;
}): Promise<string | null> {
  const response = await fetch(WISPR_FLOW_ENDPOINT, {
    method: "POST",
    signal: params.signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      audio: params.audioBase64,
      language: [params.lang],
      context: {
        app: {
          name: params.appName,
          type: "other",
        },
        dictionary_context: params.vocabulary,
      },
    }),
  });

  if (!response.ok) return null;
  const data = (await response.json()) as { text?: string };
  const text = (data.text ?? "").trim();
  return text || null;
}

async function callGroqWhisper(params: {
  audioBase64: string;
  mimeType: string;
  lang: string;
  vocabulary: readonly string[];
  apiKey: string;
  signal: AbortSignal;
}): Promise<string | null> {
  const rawBytes = Buffer.from(params.audioBase64, "base64");
  const ext = params.mimeType.includes("webm") ? "webm" : "wav";
  const blob = new Blob([rawBytes], { type: params.mimeType || "audio/wav" });

  const form = new FormData();
  form.append("file", blob, `speech.${ext}`);
  form.append("model", process.env.GROQ_STT_MODEL ?? "whisper-large-v3-turbo");
  if (params.lang === "hi" || params.lang === "en") {
    form.append("language", params.lang);
  }
  if (params.vocabulary.length > 0) {
    form.append("prompt", params.vocabulary.join(", "));
  }
  form.append("response_format", "json");

  const response = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      signal: params.signal,
      headers: {
        authorization: `Bearer ${params.apiKey}`,
      },
      body: form,
    }
  );

  if (!response.ok) return null;
  const data = (await response.json()) as { text?: string };
  const text = (data.text ?? "").trim();
  return text || null;
}

export async function transcribeAudioBuffer(params: {
  audioBase64: string;
  mimeType?: string;
  lang?: string;
  appName: string;
  vocabulary: readonly string[];
  timeoutMs?: number;
}): Promise<TranscribeResult> {
  const t0 = performance.now();
  const lang = params.lang === "hi" ? "hi" : "en";
  const mimeType = params.mimeType ?? "audio/wav";
  const timeoutMs = Math.min(6000, Math.max(800, params.timeoutMs ?? 4000));

  const wisprKey = process.env.WISPR_FLOW_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (wisprKey && canUseProvider("wispr")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const text = await callWisprFlow({
        audioBase64: params.audioBase64,
        lang,
        appName: params.appName,
        vocabulary: params.vocabulary,
        apiKey: wisprKey,
        signal: controller.signal,
      });
      if (text) {
        recordProviderSuccess("wispr");
        return {
          text,
          provider: "wispr",
          sttMs: Math.round(performance.now() - t0),
          fallbackToBrowserStt: false,
        };
      }
      recordProviderFailure("wispr");
    } catch {
      recordProviderFailure("wispr");
    } finally {
      clearTimeout(timer);
    }
  }

  if (groqKey && canUseProvider("groq-stt")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const text = await callGroqWhisper({
        audioBase64: params.audioBase64,
        mimeType,
        lang,
        vocabulary: params.vocabulary,
        apiKey: groqKey,
        signal: controller.signal,
      });
      if (text) {
        recordProviderSuccess("groq-stt");
        return {
          text,
          provider: "groq-whisper",
          sttMs: Math.round(performance.now() - t0),
          fallbackToBrowserStt: false,
        };
      }
      recordProviderFailure("groq-stt");
    } catch {
      recordProviderFailure("groq-stt");
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    text: "",
    provider: "none",
    sttMs: Math.round(performance.now() - t0),
    fallbackToBrowserStt: true,
    error: !wisprKey && !groqKey ? "STT_NOT_CONFIGURED" : "STT_UNAVAILABLE",
  };
}
