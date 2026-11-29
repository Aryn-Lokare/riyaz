import { NextResponse } from "next/server";

const WISPR_FLOW_ENDPOINT =
  process.env.WISPR_FLOW_API_URL ??
  "https://platform-api.wisprflow.ai/api/v1/dash/api";

const DOMAIN_DICTIONARY = [
  "MCB",
  "lockout tag",
  "neutral terminal",
  "voltage tester",
  "switchboard",
  "Sharma Electricals",
  "Imran Bhai",
  "Aarav",
  "Meena",
  "Rajesh Ji",
];

type TranscribeJsonBody = {
  audioBase64?: string;
  lang?: string;
};

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let audioBase64 = "";
    let lang = "en";

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as TranscribeJsonBody;
      audioBase64 = (body.audioBase64 ?? "").trim();
      lang = body.lang === "hi" ? "hi" : "en";
    } else {
      const formData = await req.formData();
      const audio = formData.get("audio");
      lang = formData.get("lang") === "hi" ? "hi" : "en";
      if (audio instanceof Blob) {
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

    const wisprKey = process.env.WISPR_FLOW_API_KEY;
    if (!wisprKey) {
      return NextResponse.json(
        {
          text: "",
          fallbackToBrowserStt: true,
          error: "WISPR_FLOW_API_KEY not configured",
        },
        { status: 503 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(WISPR_FLOW_ENDPOINT, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${wisprKey}`,
        },
        body: JSON.stringify({
          audio: audioBase64,
          language: [lang],
          context: {
            app: {
              name: "Blackout: The Night Shift",
              type: "other",
            },
            dictionary_context: DOMAIN_DICTIONARY,
          },
        }),
      });

      if (!response.ok) {
        return NextResponse.json(
          { text: "", fallbackToBrowserStt: true },
          { status: response.status }
        );
      }

      const data = (await response.json()) as {
        text?: string;
        transcript?: string;
      };
      const text = (data.text ?? data.transcript ?? "").trim();
      return NextResponse.json({ text, provider: "wispr-flow" });
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json(
      { text: "", fallbackToBrowserStt: true },
      { status: 500 }
    );
  }
}
