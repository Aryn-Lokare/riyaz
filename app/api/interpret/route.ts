import { NextResponse } from "next/server";

type InterpretRequest = {
  transcript?: string;
  stage?: string;
  allowedIntents?: string[];
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as InterpretRequest;
    const transcript = (body.transcript ?? "").trim();
    const stage = body.stage ?? "unknown";
    const allowedIntents = Array.isArray(body.allowedIntents)
      ? body.allowedIntents
      : [];

    if (!transcript || allowedIntents.length === 0) {
      return NextResponse.json({ intent: null, confidence: 0 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ intent: null, confidence: 0 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 64,
          temperature: 0,
          system:
            'Classify the user utterance into ONE allowed intent or null. Reply ONLY with strict JSON: {"intent": string | null, "confidence": number}. Never invent intents.',
          messages: [
            {
              role: "user",
              content: `Stage: ${stage}\nAllowed: ${allowedIntents.join(", ")}\nUtterance: ${transcript}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        return NextResponse.json({ intent: null, confidence: 0 });
      }

      const data = (await response.json()) as {
        content?: Array<{ type: string; text?: string }>;
      };
      const text = data.content?.find((c) => c.type === "text")?.text ?? "";
      const parsed = JSON.parse(text) as {
        intent?: string | null;
        confidence?: number;
      };

      const validIntent =
        parsed.intent && allowedIntents.includes(parsed.intent)
          ? parsed.intent
          : null;

      return NextResponse.json({
        intent: validIntent,
        confidence:
          validIntent && typeof parsed.confidence === "number"
            ? Math.max(0, Math.min(1, parsed.confidence))
            : 0,
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json({ intent: null, confidence: 0 });
  }
}
