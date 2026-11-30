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
  हां: "haan",
  हाँजी: "haanji",
  हांजी: "haanji",
  जी: "ji",
  ठीक: "theek",
  सही: "sahi",
  पक्का: "pakka",
  बिल्कुल: "bilkul",
  ओके: "ok",
  नहीं: "nahi",
  नही: "nahi",
  ना: "na",
  मत: "mat",
  रहने: "rehne",
  छोड़ो: "chhodo",
  गलत: "galat",
  रुको: "ruko",
  कर: "kar",
  दो: "do",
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
    .replace(/[?!.,'"।]/g, " ")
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

  // Layer 2: Stage-filtered Fuse.js fuzzy match (exclude CONFIRM_YES/NO so
  // unrelated short words never prompt "Did you mean: confirm yes?")
  const searchItems: SearchItem[] = stageIntents
    .filter((def) => def.id !== "CONFIRM_YES" && def.id !== "CONFIRM_NO")
    .flatMap((def) =>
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

const CONFIRM_YES_PHRASES = new Set([
  "yes",
  "yeah",
  "yea",
  "yep",
  "yup",
  "ya",
  "ok",
  "okay",
  "sure",
  "confirm",
  "confirmed",
  "correct",
  "right",
  "affirmative",
  "definitely",
  "absolutely",
  "of course",
  "do it",
  "go ahead",
  "proceed",
  "please do",
  "sounds good",
  "fine",
  "true",
  "haan",
  "han",
  "haanji",
  "hanji",
  "haan ji",
  "han ji",
  "ji",
  "ji haan",
  "ji han",
  "sahi",
  "sahi hai",
  "bilkul",
  "theek",
  "thik",
  "theek hai",
  "thik hai",
  "karo",
  "kar do",
  "kardo",
  "haan karo",
  "haan kar do",
  "ok karo",
  "pakka",
]);

const CONFIRM_NO_PHRASES = new Set([
  "no",
  "nope",
  "nah",
  "na",
  "naa",
  "nai",
  "nahi",
  "nahi nahi",
  "cancel",
  "cancel it",
  "stop",
  "wait",
  "never mind",
  "nevermind",
  "wrong",
  "incorrect",
  "negative",
  "dont",
  "don't",
  "do not",
  "abort",
  "skip",
  "back",
  "not that",
  "no thanks",
  "no thank you",
  "no way",
  "mat",
  "mat karo",
  "rehne do",
  "rehnedo",
  "chhodo",
  "chodo",
  "galat",
  "ruko",
]);

const CONFIRM_POLITE_FILLERS = new Set([
  "please",
  "uh",
  "um",
  "bhaiya",
  "sir",
  "arrey",
  "kindly",
  "just",
  "now",
]);

const LEADING_NO_WORDS = new Set([
  "no",
  "nope",
  "nah",
  "na",
  "naa",
  "nai",
  "nahi",
  "cancel",
  "mat",
]);

const LEADING_YES_WORDS = new Set([
  "yes",
  "yeah",
  "yea",
  "yep",
  "yup",
  "ya",
  "ok",
  "okay",
  "sure",
  "haan",
  "han",
  "haanji",
  "hanji",
  "sahi",
  "bilkul",
]);

export type ConfirmationDecision =
  | { action: "yes" }
  | { action: "no" }
  | { action: "repeat" }
  | { action: "override"; decisions: MatchDecision[] }
  | { action: "unrecognized" };

function romanizeConfirmationTokens(raw: string): string[] {
  const cleaned = raw
    .toLowerCase()
    .replace(/[?!.,।"']/g, (ch) => (ch === "'" ? "'" : " "))
    .trim();

  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => DEVANAGARI_TO_ROMAN[tok] ?? tok);
}

/**
 * Resolve a spoken response while a "Did you mean: ...?" confirmation prompt is active.
 */
export function matchConfirmationUtterance(
  raw: string,
  pendingIntent: IntentId,
  stage: ActName
): ConfirmationDecision {
  const tokens = romanizeConfirmationTokens(raw);
  if (tokens.length === 0) return { action: "unrecognized" };

  const fullText = tokens.join(" ");
  const trimmedTokens = tokens.filter((tok) => !CONFIRM_POLITE_FILLERS.has(tok));
  const trimmedText = trimmedTokens.join(" ");

  if (CONFIRM_NO_PHRASES.has(fullText) || CONFIRM_NO_PHRASES.has(trimmedText)) {
    return { action: "no" };
  }
  if (CONFIRM_YES_PHRASES.has(fullText) || CONFIRM_YES_PHRASES.has(trimmedText)) {
    return { action: "yes" };
  }

  const first = trimmedTokens[0];
  if (first && LEADING_NO_WORDS.has(first)) {
    const remainder = trimmedTokens.slice(1).join(" ");
    if (remainder) {
      const remainderDecisions = matchUtterance(remainder, stage);
      const hasNewCommand = remainderDecisions.some(
        (d) =>
          d.status === "matched" &&
          d.intent !== "CONFIRM_YES" &&
          d.intent !== "CONFIRM_NO" &&
          d.intent !== pendingIntent
      );
      if (hasNewCommand) {
        return { action: "override", decisions: remainderDecisions };
      }
    }
    return { action: "no" };
  }

  if (first && LEADING_YES_WORDS.has(first)) {
    const second = trimmedTokens[1];
    if (second && (LEADING_NO_WORDS.has(second) || CONFIRM_NO_PHRASES.has(second))) {
      return { action: "no" };
    }
    return { action: "yes" };
  }

  // If the user repeated the pending action, or issued REPEAT / a different command
  const decisions = matchUtterance(raw, stage);
  if (
    decisions.length === 1 &&
    decisions[0].status === "matched" &&
    decisions[0].intent === "REPEAT"
  ) {
    return { action: "repeat" };
  }

  if (
    decisions.length === 1 &&
    (decisions[0].status === "matched" || decisions[0].status === "confirm") &&
    decisions[0].intent === pendingIntent
  ) {
    return { action: "yes" };
  }

  if (
    decisions.some(
      (d) =>
        d.status === "matched" &&
        d.intent !== "CONFIRM_YES" &&
        d.intent !== "CONFIRM_NO"
    )
  ) {
    return { action: "override", decisions };
  }

  return { action: "unrecognized" };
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
