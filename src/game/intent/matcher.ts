import Fuse from "fuse.js";
import type { ActName } from "../machine/types";
import { INTENT_CATALOG } from "./catalog";
import type { IntentDef, IntentId, MatchDecision } from "./types";

const FILLER_WORDS = new Set([
  "please",
  "uh",
  "um",
  "bhaiya",
  "ji",
  "sir",
  "arrey",
  "kindly",
  "just",
  "now",
  "the",
  "a",
  "an",
]);

const DEVANAGARI_TO_ROMAN: Record<string, string> = {
  खोलो: "kholo",
  बंद: "band",
  करो: "karo",
  चालू: "chalu",
  सप्लाई: "supply",
  मेन: "main",
  टेस्टर: "tester",
  दस्ताने: "gloves",
  टॉर्च: "torch",
  बोर्ड: "board",
  सॉकेट: "socket",
  टैग: "tag",
  लगाओ: "lagao",
  वोल्टेज: "voltage",
  चेक: "check",
  टर्मिनल: "terminal",
  कसो: "kaso",
  मदद: "help",
  दोबारा: "dobara",
  बोलो: "bolo",
  हाँ: "haan",
  नहीं: "nahi",
  चलो: "chalo",
  दवा: "dawa",
  दूर: "door",
  रहो: "raho",
};

const NUMBER_WORDS: Record<string, string> = {
  ek: "1",
  one: "1",
  do: "2",
  two: "2",
  teen: "3",
  three: "3",
  char: "4",
  four: "4",
};

/** Normalize raw speech transcript: lowercase, Devanagari mapping, filler stripping. */
export function normalizeUtterance(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[?!.,'"]/g, " ")
    .trim();

  const tokens = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => DEVANAGARI_TO_ROMAN[tok] ?? NUMBER_WORDS[tok] ?? tok)
    .filter((tok) => !FILLER_WORDS.has(tok));

  return tokens.join(" ");
}

/** Split multi-command utterances on "and", "then", "aur", "phir". */
export function splitMultiCommand(normalized: string): string[] {
  return normalized
    .split(/\b(?:and|then|aur|phir)\b/)
    .map((part) => part.trim())
    .filter(Boolean);
}

type SearchItem = {
  intent: IntentDef;
  phrase: string;
  normalizedPhrase: string;
};

function getStageIntents(stage: ActName): IntentDef[] {
  return INTENT_CATALOG.filter(
    (def) => def.validStages.includes("any") || def.validStages.includes(stage)
  );
}

/** Match a single normalized command against stage-filtered intents. */
export function matchSingleCommand(
  normalized: string,
  stage: ActName
): MatchDecision {
  if (!normalized) return { status: "none" };

  const stageIntents = getStageIntents(stage);
  const allowedIntents = stageIntents.map((i) => i.id);

  // Layer 1: Exact normalized phrase match
  for (const def of stageIntents) {
    for (const phrase of def.phrases) {
      if (normalizeUtterance(phrase) === normalized) {
        return {
          status: "matched",
          intent: def.id,
          confidence: 0.96,
          needsRiskConfirm: def.risk === "confirm",
          label: def.label,
        };
      }
    }
  }

  // Layer 2: Stage-filtered Fuse.js fuzzy match
  const searchItems: SearchItem[] = stageIntents.flatMap((def) =>
    def.phrases.map((phrase) => ({
      intent: def,
      phrase,
      normalizedPhrase: normalizeUtterance(phrase),
    }))
  );

  const fuse = new Fuse(searchItems, {
    keys: ["normalizedPhrase", "phrase"],
    includeScore: true,
    threshold: 0.5,
    ignoreLocation: true,
  });

  const results = fuse.search(normalized);
  if (results.length > 0 && typeof results[0].score === "number") {
    const best = results[0];
    const confidence = Math.max(0, Math.min(1, 1 - best.score!));
    const def = best.item.intent;

    if (confidence >= 0.8) {
      return {
        status: "matched",
        intent: def.id,
        confidence,
        needsRiskConfirm:
          (def.risk === "high" || def.risk === "confirm") && confidence < 0.92,
        label: def.label,
      };
    }

    if (confidence >= 0.5) {
      return {
        status: "confirm",
        intent: def.id,
        confidence,
        label: def.label,
      };
    }
  }

  // Layer 3: Below 0.50 -> defer to /api/interpret LLM fallback
  return {
    status: "fallback_llm",
    normalized,
    allowedIntents,
  };
}

/** Match a raw utterance (supporting multi-command chains) for the current act. */
export function matchUtterance(raw: string, stage: ActName): MatchDecision[] {
  const normalized = normalizeUtterance(raw);
  if (!normalized) return [{ status: "none" }];

  const parts = splitMultiCommand(normalized);
  if (parts.length === 0) return [{ status: "none" }];

  return parts.map((part) => matchSingleCommand(part, stage));
}

/** Call /api/interpret with a 2-second timeout for low-confidence transcripts. */
export async function interpretWithLlmFallback(
  transcript: string,
  stage: ActName,
  allowedIntents: IntentId[]
): Promise<{ intent: IntentId | null; confidence: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);

  try {
    const res = await fetch("/api/interpret", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ transcript, stage, allowedIntents }),
    });
    if (!res.ok) return { intent: null, confidence: 0 };
    const data = (await res.json()) as {
      intent?: IntentId | null;
      confidence?: number;
    };
    return {
      intent:
        data.intent && allowedIntents.includes(data.intent) ? data.intent : null,
      confidence: typeof data.confidence === "number" ? data.confidence : 0,
    };
  } catch {
    return { intent: null, confidence: 0 };
  } finally {
    clearTimeout(timeout);
  }
}
