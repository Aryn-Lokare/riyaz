"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMachine } from "@xstate/react";
import { getLineEntry } from "@/src/game/dialogue/getLine";
import type { DialogueLang } from "@/src/game/dialogue/types";
import {
  interpretWithLlmFallback,
  matchUtterance,
} from "@/src/game/intent/matcher";
import type { IntentId } from "@/src/game/intent/types";
import { blackoutMachine } from "@/src/game/machine/blackoutMachine";
import { computeBadge, computeWeightedScore } from "@/src/game/machine/scoring";
import type { ActName, BlackoutEvent } from "@/src/game/machine/types";
import { GameCanvas } from "@/src/game/scene/GameCanvas";
import { CaptionStrip } from "@/src/game/ui/CaptionStrip";
import { HintChips } from "@/src/game/ui/HintChips";
import { Lite2DView } from "@/src/game/ui/Lite2DView";
import { MicButton } from "@/src/game/ui/MicButton";
import { ScoreCard } from "@/src/game/ui/ScoreCard";
import { StageChecklist } from "@/src/game/ui/StageChecklist";
import { getChipsForState } from "@/src/game/ui/stageHints";
import { TopBar } from "@/src/game/ui/TopBar";
import { useSpeechInput } from "@/src/game/voice/useSpeechInput";
import { useSpeechOutput } from "@/src/game/voice/useSpeechOutput";
import { AuthGuard } from "@/src/components/AuthGuard";

function getCurrentAct(value: unknown): ActName {
  if (typeof value === "string") return value as ActName;
  if (typeof value === "object" && value !== null) {
    const key = Object.keys(value)[0];
    if (key) return key as ActName;
  }
  return "call";
}

type PendingConfirmation = {
  intent: IntentId;
  label: string;
};

function PlayContent() {
  const [snapshot, send] = useMachine(blackoutMachine);
  const [lang, setLang] = useState<DialogueLang>("en");
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [lite2D, setLite2D] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirmation | null>(null);
  const [coachSummary, setCoachSummary] = useState<string | null>(null);
  const [systemOverrideText, setSystemOverrideText] = useState<string | null>(
    null
  );

  const lastSpokenIdxRef = useRef(0);
  const submittedAttemptRef = useRef(false);

  const currentAct = getCurrentAct(snapshot.value);
  const { speak, stop: stopSpeech, missingHindiVoice } = useSpeechOutput({
    rateMultiplier: speechRate,
  });

  const dispatchIntent = useCallback(
    (intent: IntentId) => {
      setSystemOverrideText(null);
      if (intent === "CONFIRM_YES" && pendingConfirm) {
        send({ type: pendingConfirm.intent } as BlackoutEvent);
        setPendingConfirm(null);
        return;
      }
      if (intent === "CONFIRM_NO" && pendingConfirm) {
        setPendingConfirm(null);
        return;
      }
      if (intent === "CONFIRM_YES" || intent === "CONFIRM_NO") return;
      send({ type: intent } as BlackoutEvent);
    },
    [pendingConfirm, send]
  );

  const handleTranscript = useCallback(
    async (text: string) => {
      const decisions = matchUtterance(text, currentAct);

      for (const decision of decisions) {
        if (decision.status === "matched") {
          if (decision.needsRiskConfirm) {
            setPendingConfirm({
              intent: decision.intent,
              label: decision.label,
            });
            return;
          }
          dispatchIntent(decision.intent);
        } else if (decision.status === "confirm") {
          setPendingConfirm({
            intent: decision.intent,
            label: decision.label,
          });
          return;
        } else if (decision.status === "fallback_llm") {
          const llm = await interpretWithLlmFallback(
            text,
            currentAct,
            decision.allowedIntents
          );
          if (llm.intent) {
            dispatchIntent(llm.intent);
          } else {
            const entry = getLineEntry("sys_not_caught", lang);
            if (entry) setSystemOverrideText(entry.text);
          }
        } else {
          const entry = getLineEntry("sys_not_caught", lang);
          if (entry) setSystemOverrideText(entry.text);
        }
      }
    },
    [currentAct, dispatchIntent, lang]
  );

  const {
    state: voiceState,
    pipelineMode,
    transcript,
    errorMsg,
    startListening,
    stopListening,
  } = useSpeechInput({
    lang,
    onTranscript: (text) => void handleTranscript(text),
    onBargeIn: stopSpeech,
    handsFree,
  });

  // Speak newly queued dialogue lines
  useEffect(() => {
    const queue = snapshot.context.dialogueQueue;
    if (queue.length <= lastSpokenIdxRef.current) return;
    const latestId = queue[queue.length - 1];
    lastSpokenIdxRef.current = queue.length;

    const entry = getLineEntry(latestId, lang, snapshot.context.hintVars);
    if (entry) {
      speak(entry.text, entry.speaker, lang);
    }
  }, [
    snapshot.context.dialogueQueue,
    snapshot.context.hintVars,
    lang,
    speak,
  ]);

  // Persist attempt and fetch coach debrief on completion
  useEffect(() => {
    if (currentAct !== "debrief" || submittedAttemptRef.current) return;
    submittedAttemptRef.current = true;

    const weightedScore = computeWeightedScore(snapshot.context.score);
    const badge = computeBadge(
      snapshot.context.score,
      snapshot.context.mistakes
    );

    void fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startedAt: snapshot.context.startedAt,
        scores: snapshot.context.score,
        weightedScore,
        badge,
        mistakes: snapshot.context.mistakes,
        events: snapshot.context.eventLog,
      }),
    });

    void fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scores: snapshot.context.score,
        mistakes: snapshot.context.mistakes,
        badge,
        lang,
      }),
    })
      .then((r) => r.json())
      .then((data: { message?: string }) => {
        if (data.message) setCoachSummary(data.message);
      })
      .catch(() => {});
  }, [
    currentAct,
    lang,
    snapshot.context.eventLog,
    snapshot.context.mistakes,
    snapshot.context.score,
    snapshot.context.startedAt,
  ]);

  const activeCaption = useMemo(() => {
    if (systemOverrideText) {
      const sys = getLineEntry("sys_not_caught", lang);
      return sys ? { ...sys, text: systemOverrideText } : null;
    }
    const queue = snapshot.context.dialogueQueue;
    const latestId = queue[queue.length - 1];
    if (!latestId) {
      return getLineEntry("call_intro", lang);
    }
    return getLineEntry(latestId, lang, snapshot.context.hintVars);
  }, [
    lang,
    snapshot.context.dialogueQueue,
    snapshot.context.hintVars,
    systemOverrideText,
  ]);

  const chips = useMemo(
    () => getChipsForState(snapshot.value),
    [snapshot.value]
  );

  const handleReplay = () => {
    lastSpokenIdxRef.current = 0;
    submittedAttemptRef.current = false;
    setCoachSummary(null);
    setPendingConfirm(null);
    setSystemOverrideText(null);
    send({ type: "RESET" });
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* 3D Scene or Lite 2D Fallback */}
      <div className="absolute inset-0">
        {lite2D ? <Lite2DView /> : <GameCanvas />}
      </div>

      {/* Foreground HUD */}
      <div className="pointer-events-none relative z-20 flex h-full flex-col justify-between">
        <div>
          <TopBar
            currentAct={currentAct}
            lang={lang}
            onLangChange={setLang}
            captionsEnabled={captionsEnabled}
            onToggleCaptions={() => setCaptionsEnabled((c) => !c)}
            speechRate={speechRate}
            onSpeechRateChange={setSpeechRate}
            lite2D={lite2D}
            onToggleLite2D={() => setLite2D((l) => !l)}
            handsFree={handsFree}
            onToggleHandsFree={() => setHandsFree((h) => !h)}
          />

          <div className="mt-3 flex items-start justify-between px-4">
            <StageChecklist context={snapshot.context} />
            {missingHindiVoice && lang === "hi" && (
              <div className="pointer-events-auto rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-1.5 text-xs text-amber-200">
                Hindi TTS voice not installed; showing captions.
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 px-4 pb-5">
          {pendingConfirm && (
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-400/80 bg-slate-950/95 px-4 py-2 text-xs shadow-xl">
              <span>
                Did you mean:{" "}
                <strong className="text-amber-300">{pendingConfirm.label}</strong>?
              </span>
              <button
                type="button"
                onClick={() => dispatchIntent("CONFIRM_YES")}
                className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => dispatchIntent("CONFIRM_NO")}
                className="rounded bg-slate-700 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-600"
              >
                No
              </button>
            </div>
          )}

          {activeCaption && (
            <CaptionStrip
              speaker={activeCaption.speaker}
              speakerInfo={activeCaption.speakerInfo}
              text={activeCaption.text}
              tone={activeCaption.tone}
              visible={captionsEnabled}
              onRepeat={() => send({ type: "REPEAT" })}
            />
          )}

          <HintChips
            transcript={transcript}
            chips={chips}
            onChipSelect={(intent) => dispatchIntent(intent)}
          />

          {errorMsg && (
            <p className="text-xs text-amber-300">{errorMsg}</p>
          )}

          <MicButton
            state={voiceState}
            pipelineMode={pipelineMode}
            handsFree={handsFree}
            onStart={startListening}
            onStop={stopListening}
          />
        </div>
      </div>

      {currentAct === "debrief" && (
        <ScoreCard
          context={snapshot.context}
          coachSummary={coachSummary}
          onReplay={handleReplay}
        />
      )}
    </main>
  );
}

export default function PlayPage() {
  return (
    <AuthGuard>
      <PlayContent />
    </AuthGuard>
  );
}
