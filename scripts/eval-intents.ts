import fs from "node:fs";
import path from "node:path";
import { createActor } from "xstate";
import type { DialogueLang } from "../src/game/dialogue/types";
import {
  ACTION_BY_ID,
  actionToBlackoutEvent,
  getActFromSnapshot,
  type ActionId,
  type BlackoutSnapshot,
} from "../src/game/intent/actions";
import { sharedEmbeddingIndex } from "../src/game/intent/embeddings";
import { matchUtterance as legacyMatchUtterance } from "../src/game/intent/matcher";
import {
  resolveUtterance,
  type LlmClient,
  type LlmInterpretInput,
  type LlmInterpretOutput,
  type ResolveUtteranceResult,
} from "../src/game/intent/resolver";
import { blackoutMachine } from "../src/game/machine/blackoutMachine";
import type { ActName } from "../src/game/machine/types";

type ExpectedAction = {
  id: ActionId;
  parameters?: Record<string, string>;
};

type DatasetRow = {
  transcript: string;
  lang: DialogueLang;
  stage: string;
  expectedActionId?: string;
  expectedParameters?: Record<string, string>;
  expectedActions?: ExpectedAction[];
  category?: string;
};

function loadDotEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function buildSnapshotForStage(targetStage: string): BlackoutSnapshot {
  const actor = createActor(blackoutMachine).start();
  const stepsByStage: Record<string, Array<{ type: string; item?: string }>> = {
    "call.ringing": [],
    "call.onCall": [{ type: "ANSWER_CALL" }],
    kit: [{ type: "ANSWER_CALL" }, { type: "ASK_BURNING_SMELL" }, { type: "START_JOB" }],
    "investigate.lookingAround": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
    ],
    "investigate.boardOpen": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
    ],
    "danger.warnFamily": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "PROCEED_DANGER" },
    ],
    "danger.isolate": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
    ],
    "danger.lockout": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
      { type: "ISOLATE_MAIN" },
    ],
    "danger.verify": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
      { type: "ISOLATE_MAIN" },
      { type: "PLACE_LOCKOUT_TAG" },
    ],
    "danger.open": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
      { type: "ISOLATE_MAIN" },
      { type: "PLACE_LOCKOUT_TAG" },
      { type: "TEST_VOLTAGE" },
    ],
    "repair.tighten": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
      { type: "ISOLATE_MAIN" },
      { type: "PLACE_LOCKOUT_TAG" },
      { type: "TEST_VOLTAGE" },
      { type: "OPEN_SOCKET" },
    ],
    "repair.restore": [
      { type: "ANSWER_CALL" },
      { type: "ASK_BURNING_SMELL" },
      { type: "START_JOB" },
      { type: "PICK_ITEM", item: "gloves" },
      { type: "PICK_ITEM", item: "tester" },
      { type: "PICK_ITEM", item: "torch" },
      { type: "LEAVE" },
      { type: "OPEN_BOARD" },
      { type: "WARN_FAMILY" },
      { type: "ISOLATE_MAIN" },
      { type: "PLACE_LOCKOUT_TAG" },
      { type: "TEST_VOLTAGE" },
      { type: "OPEN_SOCKET" },
      { type: "TIGHTEN_TERMINAL" },
    ],
  };

  const events = stepsByStage[targetStage] ?? [];
  for (const ev of events) {
    const mapped = actionToBlackoutEvent(
      ev.type as ActionId,
      ev.item ? { item: ev.item } : undefined
    );
    if (mapped) actor.send(mapped);
  }
  const snap = actor.getSnapshot();
  actor.stop();
  return snap;
}

const EVAL_SYSTEM_PROMPT = `Map the electrician trainee's English, Hindi, or Hinglish speech to valid game actions in spoken order.
Reply ONLY with strict JSON: {"actions":[{"id":string,"parameters"?:object,"confidence":number}],"needsClarification":boolean,"clarificationQuestion"?:string}.
Rules:
- Only use action IDs and parameter enum values from validActions.
- Never invent IDs or parameter values.
- If a command is negated (e.g. "don't", "do not", "not", "mat", "nahi" blocking an action), do NOT emit that action; return actions: [] and needsClarification: true.
- If unsure or out-of-stage, return actions: [] with needsClarification: true.`;

const nodeGroqLlmClient: LlmClient = async (
  input: LlmInterpretInput
): Promise<LlmInterpretOutput> => {
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    return {
      actions: [],
      needsClarification: false,
      llmMs: 0,
      error: "GROQ_API_KEY_NOT_SET",
    };
  }

  const t0 = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs);

  try {
    const compactActions = input.validActions.map((a) =>
      a.parameters
        ? { id: a.id, description: a.description, parameters: a.parameters }
        : { id: a.id, description: a.description }
    );
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_INTERPRET_MODEL ?? "openai/gpt-oss-20b",
        temperature: 0,
        max_tokens: 500,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: EVAL_SYSTEM_PROMPT },
          {
            role: "user",
            content: JSON.stringify({
              stage: input.stage,
              lang: input.lang,
              transcript: input.transcript,
              validActions: compactActions,
            }),
          },
        ],
      }),
    });

    if (!res.ok) {
      return {
        actions: [],
        needsClarification: false,
        llmMs: Math.round(performance.now() - t0),
        error: `HTTP_${res.status}`,
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content) as Partial<LlmInterpretOutput>;
    return {
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      needsClarification: Boolean(parsed.needsClarification),
      clarificationQuestion: parsed.clarificationQuestion,
      llmMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    return {
      actions: [],
      needsClarification: false,
      llmMs: Math.round(performance.now() - t0),
      error: err instanceof Error ? err.message : "LLM_ERROR",
    };
  } finally {
    clearTimeout(timer);
  }
};

function getExpectedList(row: DatasetRow): ExpectedAction[] {
  if (row.expectedActions && row.expectedActions.length > 0) {
    return row.expectedActions;
  }
  if (!row.expectedActionId || row.expectedActionId === "NONE") {
    return [];
  }
  return [
    {
      id: row.expectedActionId as ActionId,
      parameters: row.expectedParameters,
    },
  ];
}

function actionsMatch(
  actual: Array<{ id: ActionId; parameters?: Record<string, string> }>,
  expected: ExpectedAction[]
): boolean {
  if (actual.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (actual[i].id !== expected[i].id) return false;
    const expParams = expected[i].parameters;
    if (expParams) {
      for (const [k, v] of Object.entries(expParams)) {
        if (actual[i].parameters?.[k] !== v) return false;
      }
    }
  }
  return true;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

function mapLegacyIntent(
  intent: string
): { id: ActionId; parameters?: Record<string, string> } | null {
  switch (intent) {
    case "PICK_GLOVES":
      return { id: "PICK_ITEM", parameters: { item: "gloves" } };
    case "PICK_TESTER":
      return { id: "PICK_ITEM", parameters: { item: "tester" } };
    case "PICK_TORCH":
      return { id: "PICK_ITEM", parameters: { item: "torch" } };
    case "PICK_SCREWDRIVER":
      return { id: "PICK_ITEM", parameters: { item: "screwdriver" } };
    case "CONFIRM_YES":
      return { id: "YES" };
    case "CONFIRM_NO":
      return { id: "NO" };
    default:
      return intent in ACTION_BY_ID ? { id: intent as ActionId } : null;
  }
}

async function main(): Promise<void> {
  loadDotEnv();
  const args = new Set(process.argv.slice(2));
  const baselineOnly = args.has("--baseline");
  const skipComparison = args.has("--no-baseline");

  const datasetPath = path.resolve(process.cwd(), "data/utterances.json");
  const dataset = JSON.parse(
    fs.readFileSync(datasetPath, "utf8")
  ) as DatasetRow[];

  const snapshotCache = new Map<string, BlackoutSnapshot>();
  const getSnapshot = (stage: string): BlackoutSnapshot => {
    const existing = snapshotCache.get(stage);
    if (existing) return existing;
    const built = buildSnapshotForStage(stage);
    snapshotCache.set(stage, built);
    return built;
  };

  if (!baselineOnly) {
    console.log("Pre-warming multilingual embedding model...");
    const pre = await sharedEmbeddingIndex.prewarm();
    console.log(
      `Pre-warm complete: ${pre.cachedCount} action vectors cached in ${pre.durationMs}ms\n`
    );

    let totalCorrect = 0;
    const langStats: Record<string, { ok: number; total: number }> = {};
    const pathStats: Record<string, { ok: number; total: number }> = {};
    let confirmedCount = 0;
    let highRiskFalseAccepts = 0;
    let highRiskNegativeTotal = 0;
    const latencies: number[] = [];
    const failures: string[] = [];

    for (const row of dataset) {
      const snap = getSnapshot(row.stage);
      const expected = getExpectedList(row);

      const res: ResolveUtteranceResult = await resolveUtterance(
        row.transcript,
        row.lang,
        snap,
        {
          bypassCache: true,
          llmClient: nodeGroqLlmClient,
        }
      );

      // Pace live Groq API calls in batch eval to avoid free-tier 429 rate limits
      if (res.timings.llmMs > 0) {
        await new Promise((r) => setTimeout(r, 600));
      }

      latencies.push(res.timings.totalMs);
      if (res.status === "confirm") confirmedCount += 1;

      const resolvedAll = [
        ...res.executeSteps,
        ...(res.confirmStep ? [res.confirmStep] : []),
        ...res.remainingSteps,
      ].map((s) => ({ id: s.id, parameters: s.parameters }));

      const ok = actionsMatch(resolvedAll, expected);
      if (ok) totalCorrect += 1;
      else {
        failures.push(
          `[${row.stage}][${row.lang}] "${row.transcript}" -> expected ${JSON.stringify(expected)} got ${JSON.stringify(resolvedAll)} (path=${res.path}, status=${res.status})`
        );
      }

      // Check high-risk false accepts (accepted directly without confirmation when wrong)
      const isNegativeOrNonHighRiskExpected =
        expected.length === 0 ||
        expected.some((e) => ACTION_BY_ID[e.id].risk !== "high");
      if (isNegativeOrNonHighRiskExpected) {
        highRiskNegativeTotal += 1;
        const falselyAcceptedHighRisk = res.executeSteps.some(
          (s) =>
            ACTION_BY_ID[s.id].risk === "high" &&
            !expected.some((e) => e.id === s.id)
        );
        if (falselyAcceptedHighRisk) highRiskFalseAccepts += 1;
      }

      langStats[row.lang] ??= { ok: 0, total: 0 };
      langStats[row.lang].total += 1;
      if (ok) langStats[row.lang].ok += 1;

      pathStats[res.path] ??= { ok: 0, total: 0 };
      pathStats[res.path].total += 1;
      if (ok) pathStats[res.path].ok += 1;
    }

    console.log("=== NEW RESOLVER EVALUATION ===");
    console.log(
      `Overall accuracy: ${totalCorrect}/${dataset.length} (${((totalCorrect / dataset.length) * 100).toFixed(1)}%)`
    );
    for (const [langKey, st] of Object.entries(langStats)) {
      console.log(
        `  Accuracy [${langKey}]: ${st.ok}/${st.total} (${((st.ok / st.total) * 100).toFixed(1)}%)`
      );
    }
    for (const [pKey, st] of Object.entries(pathStats)) {
      console.log(
        `  Accuracy [path=${pKey}]: ${st.ok}/${st.total} (${((st.ok / st.total) * 100).toFixed(1)}%)`
      );
    }
    console.log(
      `High-risk false-accept rate: ${highRiskFalseAccepts}/${highRiskNegativeTotal} (${highRiskNegativeTotal ? ((highRiskFalseAccepts / highRiskNegativeTotal) * 100).toFixed(2) : "0.00"}%)`
    );
    console.log(
      `Confirmation rate: ${confirmedCount}/${dataset.length} (${((confirmedCount / dataset.length) * 100).toFixed(1)}%)`
    );
    console.log(
      `Latency: p50=${percentile(latencies, 50)}ms, p95=${percentile(latencies, 95)}ms\n`
    );

    if (failures.length > 0) {
      console.log("Mismatches:");
      for (const f of failures) console.log(`  - ${f}`);
      console.log("");
    }
  }

  if (baselineOnly || !skipComparison) {
    let baseCorrect = 0;
    const baseLangStats: Record<string, { ok: number; total: number }> = {};
    let baseConfirmCount = 0;
    let baseHighRiskFalseAccepts = 0;
    let baseHighRiskNegativeTotal = 0;
    const baseLatencies: number[] = [];

    for (const row of dataset) {
      const snap = getSnapshot(row.stage);
      const act: ActName = getActFromSnapshot(snap);
      const expected = getExpectedList(row);

      const t0 = performance.now();
      const decisions = legacyMatchUtterance(row.transcript, act);
      const dt = Math.round(performance.now() - t0);
      baseLatencies.push(dt);

      const actual: Array<{ id: ActionId; parameters?: Record<string, string> }> =
        [];
      let hadConfirm = false;
      let hadFalseHighRiskAccept = false;

      for (const d of decisions) {
        if (d.status === "matched" || d.status === "confirm") {
          if (d.status === "confirm" || (d.status === "matched" && d.needsRiskConfirm)) {
            hadConfirm = true;
          }
          const mapped = mapLegacyIntent(d.intent);
          if (mapped) {
            actual.push(mapped);
            if (
              d.status === "matched" &&
              !d.needsRiskConfirm &&
              ACTION_BY_ID[mapped.id].risk === "high" &&
              !expected.some((e) => e.id === mapped.id)
            ) {
              hadFalseHighRiskAccept = true;
            }
          }
        }
      }

      if (hadConfirm) baseConfirmCount += 1;
      const isNegativeOrNonHighRiskExpected =
        expected.length === 0 ||
        expected.some((e) => ACTION_BY_ID[e.id].risk !== "high");
      if (isNegativeOrNonHighRiskExpected) {
        baseHighRiskNegativeTotal += 1;
        if (hadFalseHighRiskAccept) baseHighRiskFalseAccepts += 1;
      }

      const ok = actionsMatch(actual, expected);
      if (ok) baseCorrect += 1;

      baseLangStats[row.lang] ??= { ok: 0, total: 0 };
      baseLangStats[row.lang].total += 1;
      if (ok) baseLangStats[row.lang].ok += 1;
    }

    console.log("=== BASELINE (LEGACY PHRASE MATCHER) ===");
    console.log(
      `Overall accuracy: ${baseCorrect}/${dataset.length} (${((baseCorrect / dataset.length) * 100).toFixed(1)}%)`
    );
    for (const [langKey, st] of Object.entries(baseLangStats)) {
      console.log(
        `  Accuracy [${langKey}]: ${st.ok}/${st.total} (${((st.ok / st.total) * 100).toFixed(1)}%)`
      );
    }
    console.log(
      `High-risk false-accept rate: ${baseHighRiskFalseAccepts}/${baseHighRiskNegativeTotal} (${baseHighRiskNegativeTotal ? ((baseHighRiskFalseAccepts / baseHighRiskNegativeTotal) * 100).toFixed(2) : "0.00"}%)`
    );
    console.log(
      `Confirmation rate: ${baseConfirmCount}/${dataset.length} (${((baseConfirmCount / dataset.length) * 100).toFixed(1)}%)`
    );
    console.log(
      `Latency: p50=${percentile(baseLatencies, 50)}ms, p95=${percentile(baseLatencies, 95)}ms`
    );
  }
}

void main();
