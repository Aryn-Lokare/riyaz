import { NextResponse } from "next/server";

type CoachRequest = {
  scores?: {
    safety: number;
    order: number;
    diagnosis: number;
    comms: number;
  };
  mistakes?: string[];
  badge?: string;
  lang?: "en" | "hi";
};

function ruleBasedCoach(body: CoachRequest): string {
  const mistakes = body.mistakes ?? [];
  if (mistakes.includes("liveContact")) {
    return body.lang === "hi"
      ? "Aaj live socket kholne ki galti hui, lekin aapne isolate, lockout aur test karke sahi sudhar kiya. Hamesha pehle 0V confirm karein."
      : "You touched a live socket once, but recovered by isolating, locking out, and verifying 0V. Always prove dead before touching.";
  }
  if (mistakes.length > 0) {
    return body.lang === "hi"
      ? "Kaam accha raha. Agli baar safety steps ka order bilkul sahi rakhein: warn, isolate, lock out, test, phir repair."
      : "Good repair work. Next time keep the safety sequence strict: warn, isolate, lock out, test, then touch.";
  }
  return body.lang === "hi"
    ? "Shaandaar! Aapne har safety rule follow kiya aur bina kisi galti ke light wapas laayi."
    : "Outstanding shift! You followed every safety rule in order and restored power without a single mistake.";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CoachRequest;
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        message: ruleBasedCoach(body),
        source: "rule-based",
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 120,
          temperature: 0.4,
          system:
            "You are Imran Bhai, a kind senior electrician mentor. Give a 2-sentence encouraging debrief based on the trainee's scores and mistakes.",
          messages: [
            {
              role: "user",
              content: JSON.stringify(body),
            },
          ],
        }),
      });

      if (!res.ok) {
        return NextResponse.json({
          message: ruleBasedCoach(body),
          source: "rule-based",
        });
      }

      const data = (await res.json()) as {
        content?: Array<{ type: string; text?: string }>;
      };
      const text = data.content?.find((c) => c.type === "text")?.text?.trim();
      return NextResponse.json({
        message: text || ruleBasedCoach(body),
        source: text ? "claude" : "rule-based",
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json({
      message: "Remember: isolate, lock out, test, then touch.",
      source: "rule-based",
    });
  }
}
