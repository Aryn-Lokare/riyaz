import { dialogue, dialogueVariants, speakerConfig } from "./dialogue";
import type { DialogueLang, DialogueLine, SpeakerConfig } from "./types";

const lastVariantIndex: Record<string, number> = {};

function pickVariantIndex(id: string, count: number): number {
  const prev = lastVariantIndex[id];
  if (count <= 1) return 0;
  let next = Math.floor(Math.random() * count);
  if (next === prev) {
    next = (next + 1 + Math.floor(Math.random() * (count - 1))) % count;
  }
  lastVariantIndex[id] = next;
  return next;
}

function interpolate(
  text: string,
  vars?: Record<string, string>
): string {
  if (!vars) return text;
  return Object.entries(vars).reduce(
    (acc, [key, val]) => acc.replaceAll(`{${key}}`, val),
    text
  );
}

/**
 * Return localized text for a dialogue line id.
 * If the line has alternate phrasings in `dialogueVariants`,
 * selects one at random without repeating consecutively.
 */
export function getLine(
  id: string,
  lang: DialogueLang = "en",
  vars?: Record<string, string>
): string {
  const variants = dialogueVariants[id];
  if (variants && variants.length > 0) {
    const idx = pickVariantIndex(id, variants.length);
    return interpolate(variants[idx][lang], vars);
  }

  const entry = dialogue[id];
  if (!entry) return id;
  return interpolate(entry[lang], vars);
}

/**
 * Return the full DialogueLine metadata and resolved text for a given id.
 */
export function getLineEntry(
  id: string,
  lang: DialogueLang = "en",
  vars?: Record<string, string>
): (DialogueLine & { text: string; speakerInfo: SpeakerConfig }) | null {
  const entry = dialogue[id];
  if (!entry) return null;
  return {
    ...entry,
    text: getLine(id, lang, vars),
    speakerInfo: speakerConfig[entry.speaker],
  };
}
