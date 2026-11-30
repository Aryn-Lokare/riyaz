"use client";

import { useCallback, useRef, useState } from "react";
import { speakerConfig } from "../dialogue/dialogue";
import type { DialogueLang, Speaker } from "../dialogue/types";

export type UseSpeechOutputOptions = {
  rateMultiplier?: number;
  muted?: boolean;
};

/**
 * Browser speechSynthesis output hook with per-speaker pitch/rate,
 * barge-in cancellation, and one-time warning if Hindi voice is unavailable.
 */
export function useSpeechOutput({
  rateMultiplier = 1,
  muted = false,
}: UseSpeechOutputOptions = {}) {
  const [speaking, setSpeaking] = useState(false);
  const [missingHindiVoice, setMissingHindiVoice] = useState(false);
  const warnedHindiRef = useRef(false);
  const speechSeqRef = useRef(0);

  const stop = useCallback(() => {
    speechSeqRef.current += 1;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (
      text: string,
      speaker: Speaker,
      lang: DialogueLang,
      onEnd?: () => void
    ) => {
      if (
        muted ||
        !text ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return;
      }

      const synth = window.speechSynthesis;
      speechSeqRef.current += 1;
      const seq = speechSeqRef.current;
      synth.cancel();

      const voices = synth.getVoices();
      const targetLang = lang === "hi" ? "hi-IN" : "en-IN";
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(lang));

      if (lang === "hi" && !matchedVoice && !warnedHindiRef.current) {
        warnedHindiRef.current = true;
        setMissingHindiVoice(true);
      }

      const utterance = new SpeechSynthesisUtterance(text);
      const cfg = speakerConfig[speaker];
      utterance.lang = targetLang;
      utterance.pitch = cfg.tts.pitch;
      utterance.rate = Math.max(0.6, Math.min(1.6, cfg.tts.rate * rateMultiplier));
      if (matchedVoice) utterance.voice = matchedVoice;

      utterance.onstart = () => {
        if (speechSeqRef.current === seq) setSpeaking(true);
      };
      utterance.onend = () => {
        if (speechSeqRef.current === seq) {
          setSpeaking(false);
          onEnd?.();
        }
      };
      utterance.onerror = () => {
        if (speechSeqRef.current === seq) setSpeaking(false);
      };

      synth.speak(utterance);
    },
    [muted, rateMultiplier]
  );

  return {
    speak,
    stop,
    speaking,
    missingHindiVoice,
  };
}
