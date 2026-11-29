"use client";

import type { VoiceInputState, VoicePipelineMode } from "../voice/useSpeechInput";

type MicButtonProps = {
  state: VoiceInputState;
  pipelineMode: VoicePipelineMode;
  handsFree: boolean;
  onStart: () => void;
  onStop: () => void;
};

export function MicButton({
  state,
  pipelineMode,
  handsFree,
  onStart,
  onStop,
}: MicButtonProps) {
  const isListening = state === "listening";
  const isProcessing = state === "processing";

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1">
      <button
        type="button"
        aria-label={isListening ? "Listening, release to send" : "Hold to speak"}
        onMouseDown={!handsFree ? onStart : undefined}
        onMouseUp={!handsFree ? onStop : undefined}
        onMouseLeave={!handsFree && isListening ? onStop : undefined}
        onTouchStart={!handsFree ? onStart : undefined}
        onTouchEnd={!handsFree ? onStop : undefined}
        onClick={handsFree ? (isListening ? onStop : onStart) : undefined}
        className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 font-semibold shadow-xl transition ${
          isListening
            ? "scale-105 border-rose-400 bg-rose-600 text-white ring-4 ring-rose-500/40"
            : isProcessing
            ? "border-amber-400 bg-amber-600 text-slate-950"
            : "border-amber-400/80 bg-slate-900 text-amber-300 hover:bg-slate-800"
        }`}
      >
        {isListening ? "REC" : isProcessing ? "..." : "MIC"}
      </button>

      <span className="text-[11px] text-slate-300">
        {handsFree
          ? isListening
            ? "Tap to stop"
            : "Tap to speak"
          : "Hold Space or Mic"}{" "}
        ·{" "}
        <span className="text-slate-400">
          {pipelineMode === "wispr-flow" ? "Wispr Flow" : "Browser STT"}
        </span>
      </span>
    </div>
  );
}
