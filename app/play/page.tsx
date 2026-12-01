"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMachine } from "@xstate/react";
import { getLineEntry } from "@/src/game/dialogue/getLine";
import type { DialogueLang } from "@/src/game/dialogue/types";
import {
  actionToBlackoutEvent,
  getActFromSnapshot,
  validActions,
  type ActionId,
} from "@/src/game/intent/actions";
import {
  prewarmResolver,
  resolveUtterance,
  type ResolvedActionStep,
} from "@/src/game/intent/resolver";
import type { IntentId } from "@/src/game/intent/types";
import { blackoutMachine } from "@/src/game/machine/blackoutMachine";
import { computeBadge, computeWeightedScore } from "@/src/game/machine/scoring";
import type { BlackoutEvent } from "@/src/game/machine/types";
import { GameCanvas } from "@/src/game/scene/GameCanvas";
import { CaptionStrip } from "@/src/game/ui/CaptionStrip";
import { HintChips, type ActionDrawerOption } from "@/src/game/ui/HintChips";
import { Lite2DView } from "@/src/game/ui/Lite2DView";
import { MicButton } from "@/src/game/ui/MicButton";
import { ScoreCard } from "@/src/game/ui/ScoreCard";
import { StageChecklist } from "@/src/game/ui/StageChecklist";
import { getChipsForState } from "@/src/game/ui/stageHints";
import { TopBar } from "@/src/game/ui/TopBar";
import { useSpeechInput } from "@/src/game/voice/useSpeechInput";
import { useSpeechOutput } from "@/src/game/voice/useSpeechOutput";
import { AuthGuard } from "@/src/components/AuthGuard";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import {
  getDemoProfile,
  isDemoSessionClient,
} from "@/src/lib/auth/demoSession";
import { DEFAULT_SCENARIO_ID } from "@/src/scenarios/registry";
import {
  recordSimulationRun,
  type BadgeRank,
} from "@/src/lib/gamification/progress";

type PendingConfirmation = {
  step: ResolvedActionStep;
  remainingSteps: ResolvedActionStep[];
  label: string;
};

function formatStepLabel(step: ResolvedActionStep): string {
  const base = step.description.replace(/\.$/, "").toLowerCase();
  if (step.parameters && Object.keys(step.parameters).length > 0) {
    return `${base} (${Object.values(step.parameters).join(", ")})`;
  }
  return base;
}

function formatActionTitle(id: ActionId, parameters?: Record<string, string>): string {
  const prettyId = id
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  if (parameters && Object.keys(parameters).length > 0) {
    return `${prettyId}: ${Object.values(parameters).join(", ")}`;
  }
  return prettyId;
}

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
  const [learnerName, setLearnerName] = useState<string>("Trainee");
  const [runGamification, setRunGamification] = useState<{
    xpEarned: number;
    pureVoice: boolean;
    streakDays: number;
    isNewBest: boolean;
  } | null>(null);
  const [systemOverrideText, setSystemOverrideText] = useState<string | null>(
    null
  );
  const [isWarmingUp, setIsWarmingUp] = useState(true);
  const [isResolving, setIsResolving] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const lastSpokenIdxRef = useRef(0);
  const submittedAttemptRef = useRef(false);
  const usedTapHintRef = useRef(false);
  const turnVersionRef = useRef(0);
  const pendingConfirmRef = useRef<PendingConfirmation | null>(null);
  const spokenConfirmRef = useRef<PendingConfirmation | null>(null);
  const pipelineModeRef = useRef<"wispr-flow" | "browser-stt">("browser-stt");
  const startListeningRef = useRef<() => void>(() => {});
  const abortListeningRef = useRef<() => void>(() => {});
  const snapshotRef = useRef(snapshot);

  useEffect(() => {
    pendingConfirmRef.current = pendingConfirm;
  }, [pendingConfirm]);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    if (isDemoSessionClient()) {
      const demo = getDemoProfile();
      setLearnerName(demo.full_name);
      if (
        demo.spoken_languages.includes("hi") ||
        demo.spoken_languages.includes("hinglish")
      ) {
        setLang("hi");
      }
      return;
    }

    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    void supabase.auth.getUser().then(({ data: { user } }) => {
      const fullName = user?.user_metadata?.full_name;
      if (typeof fullName === "string" && fullName.trim()) {
        setLearnerName(fullName.trim());
      } else if (user?.email) {
        setLearnerName(user.email.split("@")[0] || "Trainee");
      }
      const langs = user?.user_metadata?.spoken_languages;
      if (
        Array.isArray(langs) &&
        (langs.includes("hi") || langs.includes("hinglish"))
      ) {
        setLang("hi");
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    const timeout = setTimeout(() => {
      if (active) setIsWarmingUp(false);
    }, 3000);
    void prewarmResolver().then(() => {
      if (active) setIsWarmingUp(false);
    });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, []);

  const currentAct = getActFromSnapshot(snapshot);
  const { speak, stop: stopSpeech, missingHindiVoice } = useSpeechOutput({
    rateMultiplier: speechRate,
  });

  const speakConfirmAndListen = useCallback(
    (text: string, targetConfirm: PendingConfirmation) => {
      speak(text, "system", lang, () => {
        if (
          pendingConfirmRef.current === targetConfirm &&
          pipelineModeRef.current === "browser-stt"
        ) {
          startListeningRef.current();
        }
      });
    },
    [lang, speak]
  );

  const executeStep = useCallback(
    (step: ResolvedActionStep) => {
      const event = actionToBlackoutEvent(step.id, step.parameters);
      if (event) send(event);
    },
    [send]
  );

  const runRemainingSteps = useCallback(
    (steps: ResolvedActionStep[]) => {
      for (let i = 0; i < steps.length; i += 1) {
        const step = steps[i];
        if (step.needsConfirm) {
          setPendingConfirm({
            step,
            remainingSteps: steps.slice(i + 1),
            label: formatStepLabel(step),
          });
          return;
        }
        executeStep(step);
      }
    },
    [executeStep]
  );

  const handleConfirmChoice = useCallback(
    (choice: "YES" | "NO") => {
      setSystemOverrideText(null);
      setFallbackNotice(null);
      const activeConfirm = pendingConfirmRef.current;
      if (!activeConfirm) return;

      abortListeningRef.current();
      stopSpeech();
      setPendingConfirm(null);

      if (choice === "YES") {
        executeStep(activeConfirm.step);
        if (activeConfirm.remainingSteps.length > 0) {
          runRemainingSteps(activeConfirm.remainingSteps);
        }
      }
    },
    [executeStep, runRemainingSteps, stopSpeech]
  );

  const handleActionSelect = useCallback(
    (id: ActionId, parameters?: Record<string, string>) => {
      usedTapHintRef.current = true;
      setSystemOverrideText(null);
      setFallbackNotice(null);
      if (id === "YES" || id === "NO") {
        handleConfirmChoice(id);
        return;
      }
      setPendingConfirm(null);
      const event = actionToBlackoutEvent(id, parameters);
      if (event) send(event);
    },
    [handleConfirmChoice, send]
  );

  const handleChipSelect = useCallback(
    (intent: IntentId) => {
      usedTapHintRef.current = true;
      setSystemOverrideText(null);
      setFallbackNotice(null);
      if (intent === "CONFIRM_YES") {
        handleConfirmChoice("YES");
        return;
      }
      if (intent === "CONFIRM_NO") {
        handleConfirmChoice("NO");
        return;
      }
      setPendingConfirm(null);
      send({ type: intent } as BlackoutEvent);
    },
    [handleConfirmChoice, send]
  );

  const handleTranscript = useCallback(
    async (text: string) => {
      const turnVersion = ++turnVersionRef.current;
      setIsResolving(true);
      setFallbackNotice(null);
      try {
        const activeConfirm = pendingConfirmRef.current;
        const result = await resolveUtterance(
          text,
          lang,
          snapshotRef.current,
          {
            pendingConfirmActive: Boolean(activeConfirm),
          }
        );

        if (turnVersion !== turnVersionRef.current) return;

        if (result.fallbackNotice) {
          setFallbackNotice(result.fallbackNotice);
        }

        if (activeConfirm) {
          const allSteps = [
            ...result.executeSteps,
            ...(result.confirmStep ? [result.confirmStep] : []),
          ];

          if (allSteps.length === 1 && allSteps[0].id === "YES") {
            handleConfirmChoice("YES");
            return;
          }
          if (allSteps.length === 1 && allSteps[0].id === "NO") {
            handleConfirmChoice("NO");
            return;
          }
          if (allSteps.length === 1 && allSteps[0].id === "REPEAT") {
            const entry = getLineEntry("sys_confirm_template", lang, {
              intent: activeConfirm.label,
            });
            const promptText =
              entry?.text ??
              `Did you mean: ${activeConfirm.label}? Say yes or no.`;
            speakConfirmAndListen(promptText, activeConfirm);
            return;
          }
          if (
            allSteps.length === 1 &&
            allSteps[0].id === activeConfirm.step.id
          ) {
            handleConfirmChoice("YES");
            return;
          }

          if (result.status === "none") {
            const retryEntry = getLineEntry("sys_confirm_retry", lang);
            const retryText = retryEntry?.text ?? "Please say yes or no.";
            setSystemOverrideText(retryText);
            speakConfirmAndListen(retryText, activeConfirm);
            return;
          }

          // Clear old confirmation if player gave a different valid command
          setPendingConfirm(null);
        }

        setSystemOverrideText(null);
        for (const step of result.executeSteps) {
          executeStep(step);
        }

        if (result.confirmStep) {
          setPendingConfirm({
            step: result.confirmStep,
            remainingSteps: result.remainingSteps,
            label: formatStepLabel(result.confirmStep),
          });
          return;
        }

        if (result.status === "none") {
          if (result.clarificationQuestion) {
            setSystemOverrideText(result.clarificationQuestion);
          } else {
            const entry = getLineEntry("sys_not_caught", lang);
            if (entry) setSystemOverrideText(entry.text);
          }
        }
      } finally {
        setIsResolving(false);
      }
    },
    [executeStep, handleConfirmChoice, lang, speakConfirmAndListen]
  );

  const {
    state: voiceState,
    pipelineMode,
    transcript,
    errorMsg,
    startListening,
    stopListening,
    abortListening,
  } = useSpeechInput({
    lang,
    scenarioId: DEFAULT_SCENARIO_ID,
    onTranscript: (text) => void handleTranscript(text),
    onBargeIn: () => {
      turnVersionRef.current += 1;
      stopSpeech();
    },
    handsFree,
  });

  useEffect(() => {
    pipelineModeRef.current = pipelineMode;
  }, [pipelineMode]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  useEffect(() => {
    abortListeningRef.current = abortListening;
  }, [abortListening]);

  // Speak "Did you mean: ...?" and auto-listen when Browser STT is active
  useEffect(() => {
    if (!pendingConfirm) {
      spokenConfirmRef.current = null;
      return;
    }
    if (spokenConfirmRef.current === pendingConfirm) return;
    spokenConfirmRef.current = pendingConfirm;

    const entry = getLineEntry("sys_confirm_template", lang, {
      intent: pendingConfirm.label,
    });
    const promptText =
      entry?.text ?? `Did you mean: ${pendingConfirm.label}? Say yes or no.`;
    speakConfirmAndListen(promptText, pendingConfirm);
  }, [lang, pendingConfirm, speakConfirmAndListen]);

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
    const pureVoice = !usedTapHintRef.current;

    void recordSimulationRun({
      scores: snapshot.context.score,
      weightedScore,
      badge: badge as BadgeRank,
      mistakes: snapshot.context.mistakes,
      pureVoice,
    }).then(({ state, xpEarned, isNewBest }) => {
      setRunGamification({
        xpEarned,
        pureVoice,
        streakDays: state.streakDays,
        isNewBest,
      });
    });

    void fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        learnerName,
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

  const drawerActions = useMemo<ActionDrawerOption[]>(() => {
    const allowed = validActions(snapshot).filter(
      (a) => a.id !== "YES" && a.id !== "NO"
    );
    const items: ActionDrawerOption[] = [];
    for (const action of allowed) {
      if (action.parameters) {
        const [paramName, values] = Object.entries(action.parameters)[0] ?? [];
        if (paramName && values) {
          for (const val of values) {
            const params = { [paramName]: val };
            items.push({
              key: `${action.id}:${val}`,
              id: action.id,
              label: formatActionTitle(action.id, params),
              description: action.description,
              parameters: params,
            });
          }
          continue;
        }
      }
      items.push({
        key: action.id,
        id: action.id,
        label: formatActionTitle(action.id),
        description: action.description,
      });
    }
    return items;
  }, [snapshot]);

  const handleReplay = () => {
    abortListening();
    stopSpeech();
    lastSpokenIdxRef.current = 0;
    submittedAttemptRef.current = false;
    usedTapHintRef.current = false;
    setRunGamification(null);
    setCoachSummary(null);
    setPendingConfirm(null);
    setSystemOverrideText(null);
    setFallbackNotice(null);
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
            <div className="flex flex-col items-end gap-2">
              {isWarmingUp && (
                <div className="pointer-events-auto rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-300">
                  Getting voice models ready...
                </div>
              )}
              {missingHindiVoice && lang === "hi" && (
                <div className="pointer-events-auto rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-1.5 text-xs text-amber-200">
                  Hindi TTS voice not installed; showing captions.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 px-4 pb-5">
          {pendingConfirm && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-xl border border-amber-400/80 bg-slate-950/95 px-4 py-2 text-xs shadow-xl">
              <span>
                Did you mean:{" "}
                <strong className="text-amber-300">{pendingConfirm.label}</strong>?{" "}
                <span className="text-slate-400">
                  ({lang === "hi" ? 'Boliye "Haan" ya "Nahi"' : 'Say "Yes" or "No"'})
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirmChoice("YES")}
                  className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmChoice("NO")}
                  className="rounded bg-slate-700 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-600"
                >
                  No
                </button>
              </div>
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
            onChipSelect={handleChipSelect}
            allActions={drawerActions}
            onActionSelect={handleActionSelect}
          />

          {isResolving && (
            <p className="text-xs text-amber-300">Thinking...</p>
          )}
          {fallbackNotice && (
            <p className="text-xs text-amber-300">{fallbackNotice}</p>
          )}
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
          gamification={runGamification}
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
