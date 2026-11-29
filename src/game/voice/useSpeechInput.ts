"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DialogueLang } from "../dialogue/types";
import { blobTo16kWavBase64 } from "./audioWav";

export type VoiceInputState =
  | "idle"
  | "listening"
  | "processing"
  | "heard"
  | "error";

export type VoicePipelineMode = "wispr-flow" | "browser-stt";

type SpeechRecognitionResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export type UseSpeechInputOptions = {
  lang: DialogueLang;
  onTranscript: (text: string) => void;
  onBargeIn?: () => void;
  handsFree?: boolean;
};

/**
 * Push-to-talk (with optional hands-free) speech input hook.
 * Primary: Wispr Flow API via MediaRecorder -> 16kHz WAV -> /api/transcribe.
 * Fallback: Browser Web Speech API (SpeechRecognition en-IN / hi-IN).
 */
export function useSpeechInput({
  lang,
  onTranscript,
  onBargeIn,
  handsFree = false,
}: UseSpeechInputOptions) {
  const [state, setState] = useState<VoiceInputState>("idle");
  const [pipelineMode, setPipelineMode] =
    useState<VoicePipelineMode>("wispr-flow");
  const [transcript, setTranscript] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const useBrowserFallbackRef = useRef(false);

  const startBrowserSttFallback = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setState("error");
      setErrorMsg("Voice unavailable. Use tap chips below.");
      return;
    }

    setPipelineMode("browser-stt");
    try {
      const rec = new Ctor();
      rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript?.trim() ?? "";
        if (text) {
          setTranscript(text);
          setState("heard");
          onTranscript(text);
        } else {
          setState("idle");
        }
      };

      rec.onerror = () => {
        setState("error");
        setErrorMsg("Browser STT error. Use tap chips below.");
      };

      rec.onend = () => {
        setState((prev) => (prev === "listening" ? "idle" : prev));
      };

      recognitionRef.current = rec;
      rec.start();
      setState("listening");
    } catch {
      setState("error");
      setErrorMsg("Browser STT unavailable. Use tap chips below.");
    }
  }, [lang, onTranscript]);

  const startWisprFlowRecorder = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setState("processing");

        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const audioBase64 = await blobTo16kWavBase64(blob);

          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ audioBase64, lang }),
          });

          const data = (await res.json()) as {
            text?: string;
            fallbackToBrowserStt?: boolean;
          };

          if (data.text) {
            setPipelineMode("wispr-flow");
            setTranscript(data.text);
            setState("heard");
            onTranscript(data.text);
            return;
          }

          if (data.fallbackToBrowserStt || !res.ok) {
            useBrowserFallbackRef.current = true;
            setPipelineMode("browser-stt");
            setState("error");
            setErrorMsg("Wispr Flow unavailable; switched to Browser STT.");
            return;
          }

          setState("idle");
        } catch {
          useBrowserFallbackRef.current = true;
          setPipelineMode("browser-stt");
          setState("error");
          setErrorMsg("Wispr Flow failed; switched to Browser STT.");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setPipelineMode("wispr-flow");
      setState("listening");
    } catch {
      startBrowserSttFallback();
    }
  }, [lang, onTranscript, startBrowserSttFallback]);

  const startListening = useCallback(() => {
    onBargeIn?.();
    setErrorMsg(null);

    if (useBrowserFallbackRef.current || typeof MediaRecorder === "undefined") {
      startBrowserSttFallback();
      return;
    }

    void startWisprFlowRecorder();
  }, [onBargeIn, startBrowserSttFallback, startWisprFlowRecorder]);

  const stopListening = useCallback(() => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  // Push-to-talk Spacebar shortcut
  useEffect(() => {
    if (handsFree) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        !e.repeat &&
        document.activeElement?.tagName !== "INPUT"
      ) {
        e.preventDefault();
        startListening();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        stopListening();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handsFree, startListening, stopListening]);

  return {
    state,
    pipelineMode,
    transcript,
    errorMsg,
    startListening,
    stopListening,
  };
}
