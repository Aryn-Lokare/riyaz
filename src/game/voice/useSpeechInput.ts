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
  scenarioId?: string;
  onTranscript: (text: string) => void;
  onBargeIn?: () => void;
  handsFree?: boolean;
};

/**
 * Push-to-talk (with optional hands-free + VAD end-of-speech) speech input hook.
 * Primary: Browser Web Speech API or MediaRecorder -> 16kHz WAV -> /api/transcribe (Wispr Flow / Groq Whisper).
 */
export function useSpeechInput({
  lang,
  scenarioId,
  onTranscript,
  onBargeIn,
  handsFree = false,
}: UseSpeechInputOptions) {
  const [state, setState] = useState<VoiceInputState>("idle");
  const [pipelineMode, setPipelineMode] =
    useState<VoicePipelineMode>("browser-stt");
  const [transcript, setTranscript] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const vadCleanupRef = useRef<(() => void) | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const browserSttFailedRef = useRef(false);
  const audioUploadFailedRef = useRef(false);
  const stateRef = useRef<VoiceInputState>("idle");
  const onTranscriptRef = useRef(onTranscript);
  const onBargeInRef = useRef(onBargeIn);
  const startAudioUploadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    onBargeInRef.current = onBargeIn;
  }, [onBargeIn]);

  const startBrowserSttFallback = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      browserSttFailedRef.current = true;
      if (!audioUploadFailedRef.current && typeof MediaRecorder !== "undefined") {
        void startAudioUploadRef.current();
        return;
      }
      setState("error");
      setErrorMsg("Voice unavailable. Use tap chips below.");
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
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
          onTranscriptRef.current(text);
        } else {
          setState("idle");
        }
      };

      rec.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") {
          setState("idle");
          return;
        }
        browserSttFailedRef.current = true;
        if (!audioUploadFailedRef.current && typeof MediaRecorder !== "undefined") {
          setErrorMsg("Speech recognition failed; switched to audio upload.");
          void startAudioUploadRef.current();
          return;
        }
        setState("error");
        setErrorMsg("Voice unavailable. Use tap chips below.");
      };

      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        setState((prev) => (prev === "listening" ? "idle" : prev));
      };

      recognitionRef.current = rec;
      rec.start();
      setState("listening");
    } catch {
      browserSttFailedRef.current = true;
      if (!audioUploadFailedRef.current && typeof MediaRecorder !== "undefined") {
        void startAudioUploadRef.current();
        return;
      }
      setState("error");
      setErrorMsg("Voice unavailable. Use tap chips below.");
    }
  }, [lang]);

  const startWisprFlowRecorder = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      // Web Audio end-of-speech VAD: auto-stop 650ms after speech ends
      let rafId: number | null = null;
      let audioCtx: AudioContext | null = null;
      let maxTimer: ReturnType<typeof setTimeout> | null = null;
      const cleanupVad = () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        if (maxTimer !== null) clearTimeout(maxTimer);
        rafId = null;
        maxTimer = null;
        void audioCtx?.close();
        audioCtx = null;
      };
      vadCleanupRef.current = cleanupVad;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        let heardSpeech = false;
        let silenceStart = 0;
        const monitor = () => {
          if (recorder.state !== "recording") return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;

          if (avg > 14) {
            heardSpeech = true;
            silenceStart = 0;
          } else if (heardSpeech) {
            if (silenceStart === 0) silenceStart = performance.now();
            else if (performance.now() - silenceStart > 650) {
              recorder.stop();
              return;
            }
          }
          rafId = requestAnimationFrame(monitor);
        };
        rafId = requestAnimationFrame(monitor);
        maxTimer = setTimeout(() => {
          if (recorder.state === "recording") recorder.stop();
        }, 10_000);
      } catch {
        // If AudioContext fails, user still stops via push-to-talk release
      }

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        cleanupVad();
        stream.getTracks().forEach((t) => t.stop());
        setState("processing");

        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const audioBase64 = await blobTo16kWavBase64(blob);

          fetchAbortRef.current?.abort();
          const controller = new AbortController();
          fetchAbortRef.current = controller;

          const res = await fetch("/api/transcribe", {
            method: "POST",
            signal: controller.signal,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ audioBase64, lang, scenarioId }),
          });

          const data = (await res.json()) as {
            text?: string;
            fallbackToBrowserStt?: boolean;
          };

          if (data.text) {
            setPipelineMode("wispr-flow");
            setTranscript(data.text);
            setState("heard");
            onTranscriptRef.current(data.text);
            return;
          }

          audioUploadFailedRef.current = true;
          if (!browserSttFailedRef.current && getSpeechRecognitionCtor()) {
            setPipelineMode("browser-stt");
            setState("error");
            setErrorMsg("Audio upload unavailable; switched to Browser STT.");
            return;
          }
          setState("error");
          setErrorMsg("Voice unavailable. Use tap chips below.");
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            setState("idle");
            return;
          }
          audioUploadFailedRef.current = true;
          if (!browserSttFailedRef.current && getSpeechRecognitionCtor()) {
            setPipelineMode("browser-stt");
            setState("error");
            setErrorMsg("Audio upload failed; switched to Browser STT.");
            return;
          }
          setState("error");
          setErrorMsg("Voice unavailable. Use tap chips below.");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setPipelineMode("wispr-flow");
      setState("listening");
    } catch {
      audioUploadFailedRef.current = true;
      setState("error");
      setErrorMsg("Voice unavailable. Use tap chips below.");
    }
  }, [lang, scenarioId]);

  useEffect(() => {
    startAudioUploadRef.current = startWisprFlowRecorder;
  }, [startWisprFlowRecorder]);

  const startListening = useCallback(() => {
    if (stateRef.current === "listening") return;
    onBargeInRef.current?.();
    setErrorMsg(null);

    if (!browserSttFailedRef.current && getSpeechRecognitionCtor()) {
      startBrowserSttFallback();
      return;
    }

    if (!audioUploadFailedRef.current && typeof MediaRecorder !== "undefined") {
      void startWisprFlowRecorder();
      return;
    }

    setState("error");
    setErrorMsg("Voice unavailable. Use tap chips below.");
  }, [startBrowserSttFallback, startWisprFlowRecorder]);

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

  const abortListening = useCallback(() => {
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = null;
    vadCleanupRef.current?.();
    vadCleanupRef.current = null;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      mediaRecorderRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }
    setState((prev) => (prev === "listening" ? "idle" : prev));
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
    abortListening,
  };
}
