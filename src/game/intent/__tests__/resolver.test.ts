import { describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { blackoutMachine } from "../../machine/blackoutMachine";
import {
  ACTION_BY_ID,
  actionToBlackoutEvent,
  validActions,
  type ActionId,
  type BlackoutSnapshot,
} from "../actions";
import {
  ActionEmbeddingIndex,
  type EmbedderBackend,
} from "../embeddings";
import {
  resolveUtterance,
  type LlmClient,
  type ResolveUtteranceResult,
} from "../resolver";

function snapshotAt(
  steps: Array<{ id: ActionId; parameters?: Record<string, string> }>
): BlackoutSnapshot {
  const actor = createActor(blackoutMachine).start();
  for (const step of steps) {
    const ev = actionToBlackoutEvent(step.id, step.parameters);
    if (ev) actor.send(ev);
  }
  const snap = actor.getSnapshot();
  actor.stop();
  return snap;
}

/**
 * Deterministic mocked embedder that assigns orthogonal basis vectors per action
 * description and maps chosen test utterances to controllable cosine similarities.
 */
function createMockEmbedder(
  utteranceVectors: Record<string, number[]>,
  options?: { shouldThrow?: boolean }
): EmbedderBackend {
  const dim = 24;
  const actionBasis = new Map<string, number[]>();
  let nextAxis = 0;

  const basisForText = (text: string): number[] => {
    const existing = actionBasis.get(text);
    if (existing) return existing;

    const vec = new Array<number>(dim).fill(0);
    // Map action descriptions deterministically by key tokens
    const lower = text.toLowerCase();
    let idx = nextAxis % dim;
    if (lower.includes("incoming emergency customer phone call")) idx = 0;
    else if (lower.includes("target") || lower.includes("item: tester")) idx = 1;
    else if (lower.includes("item: gloves")) idx = 2;
    else if (lower.includes("item: torch")) idx = 3;
    else if (lower.includes("item: screwdriver")) idx = 4;
    else if (lower.includes("switch off the main electrical power supply")) idx = 5;
    else if (lower.includes("switch the main power supply back on")) idx = 6;
    else if (lower.includes("unscrew and remove the wall socket")) idx = 7;
    else if (lower.includes("voltage tester")) idx = 8;
    else if (lower.includes("warn the family")) idx = 9;
    else if (lower.includes("lockout warning tag")) idx = 10;
    else if (lower.includes("tighten the loose burnt neutral")) idx = 11;
    else if (lower.includes("open the main electrical distribution switchboard")) idx = 12;
    else {
      idx = 13 + (nextAxis % 10);
      nextAxis += 1;
    }
    vec[idx] = 1;
    actionBasis.set(text, vec);
    return vec;
  };

  return {
    isReady: () => !options?.shouldThrow,
    embed: async (texts: string[]) => {
      if (options?.shouldThrow) {
        throw new Error("Mock embedder failure");
      }
      return texts.map((text) => {
        if (utteranceVectors[text]) return utteranceVectors[text];
        return basisForText(text);
      });
    },
  };
}

function unitVec(axis: number, weight = 1, noiseAxis = 22, noise = 0): number[] {
  const v = new Array<number>(24).fill(0);
  v[axis] = weight;
  if (noise !== 0) v[noiseAxis] = noise;
  const norm = Math.hypot(...v);
  return v.map((x) => x / norm);
}

describe("validActions", () => {
  it("derives allowed actions directly from XState snapshot plus globals", () => {
    const ringingSnap = snapshotAt([]);
    const ringingIds = validActions(ringingSnap).map((a) => a.id);
    expect(ringingIds).toContain("ANSWER_CALL");
    expect(ringingIds).toContain("HELP");
    expect(ringingIds).toContain("REPEAT");
    expect(ringingIds).toContain("YES");
    expect(ringingIds).toContain("NO");
    expect(ringingIds).not.toContain("START_JOB");
    expect(ringingIds).not.toContain("RESTORE_SUPPLY");

    const restoreSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
      { id: "TEST_VOLTAGE" },
      { id: "OPEN_SOCKET" },
      { id: "TIGHTEN_TERMINAL" },
    ]);
    const restoreIds = validActions(restoreSnap).map((a) => a.id);
    expect(restoreIds).toContain("RESTORE_SUPPLY");
    expect(restoreIds).not.toContain("TIGHTEN_TERMINAL");
    expect(restoreIds).not.toContain("OPEN_SOCKET");
  });
});

describe("state-aware intent resolver", () => {
  it("resolves parameters via embedding path ('take the tester') and caches repeat calls", async () => {
    const kitSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
    ]);

    const embedder = createMockEmbedder({
      "take the tester": unitVec(1, 0.95, 22, 0.1),
    });
    const index = new ActionEmbeddingIndex(embedder);
    const llmMock = vi.fn<LlmClient>();
    const cache = new Map<string, ResolveUtteranceResult>();

    const first = await resolveUtterance("take the tester", "en", kitSnap, {
      embeddingIndex: index,
      llmClient: llmMock,
      cache,
    });

    expect(first.status).toBe("resolved");
    expect(first.path).toBe("embedding");
    expect(first.executeSteps).toHaveLength(1);
    expect(first.executeSteps[0]).toMatchObject({
      id: "PICK_ITEM",
      parameters: { item: "tester" },
    });
    expect(llmMock).not.toHaveBeenCalled();

    const second = await resolveUtterance("take the tester", "en", kitSnap, {
      embeddingIndex: index,
      llmClient: llmMock,
      cache,
    });
    expect(second.path).toBe("cache");
    expect(second.cacheHit).toBe(true);
    expect(second.executeSteps[0].id).toBe("PICK_ITEM");
  });

  it("handles Hindi and Hinglish phrasing via LLM path when embedding score is low", async () => {
    const verifySnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
    ]);

    const index = new ActionEmbeddingIndex(
      createMockEmbedder({
        "वोल्टेज चेक करो": unitVec(21, 1),
        "Tester se check karo current toh nahi hai": unitVec(21, 1),
      })
    );

    const llmMock = vi.fn<LlmClient>(async () => ({
      actions: [{ id: "TEST_VOLTAGE", confidence: 0.91 }],
      needsClarification: false,
      llmMs: 120,
    }));

    const hindiRes = await resolveUtterance("वोल्टेज चेक करो", "hi", verifySnap, {
      embeddingIndex: index,
      llmClient: llmMock,
      cache: new Map(),
    });
    expect(hindiRes.path).toBe("llm");
    expect(hindiRes.status).toBe("resolved");
    expect(hindiRes.executeSteps[0].id).toBe("TEST_VOLTAGE");

    const hinglishRes = await resolveUtterance(
      "Tester se check karo current toh nahi hai",
      "hi",
      verifySnap,
      {
        embeddingIndex: index,
        llmClient: llmMock,
        cache: new Map(),
      }
    );
    expect(hinglishRes.path).toBe("llm");
    expect(hinglishRes.executeSteps[0].id).toBe("TEST_VOLTAGE");
  });

  it("supports multi-command utterances and stops to confirm on high-risk steps", async () => {
    const warnSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "PROCEED_DANGER" },
    ]);

    const index = new ActionEmbeddingIndex(createMockEmbedder({}));
    const llmMock = vi.fn<LlmClient>(async () => ({
      actions: [
        { id: "WARN_FAMILY", confidence: 0.92 },
        { id: "ISOLATE_MAIN", confidence: 0.9 }, // high risk < 0.95 -> must stop and confirm!
      ],
      needsClarification: false,
    }));

    const res = await resolveUtterance(
      "Warn the family and switch off the main supply",
      "en",
      warnSnap,
      {
        embeddingIndex: index,
        llmClient: llmMock,
        cache: new Map(),
      }
    );

    expect(res.status).toBe("confirm");
    expect(res.executeSteps.map((s) => s.id)).toEqual(["WARN_FAMILY"]);
    expect(res.confirmStep).toMatchObject({
      id: "ISOLATE_MAIN",
      risk: "high",
      needsConfirm: true,
    });
  });

  it("blocks negated commands even if embeddings or LLM return a positive action", async () => {
    const restoreSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
      { id: "TEST_VOLTAGE" },
      { id: "OPEN_SOCKET" },
      { id: "TIGHTEN_TERMINAL" },
    ]);

    const index = new ActionEmbeddingIndex(
      createMockEmbedder({
        "don't switch it on": unitVec(6, 0.99),
        "supply chalu mat karo": unitVec(6, 0.99),
      })
    );
    const llmMock = vi.fn<LlmClient>(async () => ({
      actions: [{ id: "RESTORE_SUPPLY", confidence: 0.99 }],
      needsClarification: false,
    }));

    const enNeg = await resolveUtterance("don't switch it on", "en", restoreSnap, {
      embeddingIndex: index,
      llmClient: llmMock,
      cache: new Map(),
    });
    expect(enNeg.negated).toBe(true);
    expect(enNeg.status).toBe("none");
    expect(enNeg.executeSteps).toHaveLength(0);
    expect(enNeg.confirmStep).toBeNull();

    const hiNeg = await resolveUtterance(
      "supply chalu mat karo",
      "hi",
      restoreSnap,
      {
        embeddingIndex: index,
        llmClient: llmMock,
        cache: new Map(),
      }
    );
    expect(hiNeg.negated).toBe(true);
    expect(hiNeg.status).toBe("none");
    expect(hiNeg.executeSteps).toHaveLength(0);
  });

  it("rejects out-of-stage actions and invalid parameter enum values", async () => {
    const callSnap = snapshotAt([]);
    const kitSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
    ]);

    const index = new ActionEmbeddingIndex(
      createMockEmbedder({
        "switch on the supply": unitVec(21, 1),
        "take the wrench": unitVec(21, 1),
      })
    );

    const outOfStageLlm = vi.fn<LlmClient>(async () => ({
      actions: [{ id: "RESTORE_SUPPLY", confidence: 0.98 }],
      needsClarification: false,
    }));
    const outRes = await resolveUtterance(
      "switch on the supply",
      "en",
      callSnap,
      {
        embeddingIndex: index,
        llmClient: outOfStageLlm,
        cache: new Map(),
      }
    );
    expect(outRes.status).toBe("none");
    expect(outRes.executeSteps).toHaveLength(0);

    const badParamLlm = vi.fn<LlmClient>(async () => ({
      actions: [
        { id: "PICK_ITEM", parameters: { item: "wrench" }, confidence: 0.95 },
      ],
      needsClarification: false,
    }));
    const badParamRes = await resolveUtterance(
      "take the wrench",
      "en",
      kitSnap,
      {
        embeddingIndex: index,
        llmClient: badParamLlm,
        cache: new Map(),
      }
    );
    expect(badParamRes.status).toBe("none");
  });

  it("enforces confidence bands and high-risk >= 0.95 confirmation gate", async () => {
    const restoreSnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
      { id: "TEST_VOLTAGE" },
      { id: "OPEN_SOCKET" },
      { id: "TIGHTEN_TERMINAL" },
    ]);

    const index = new ActionEmbeddingIndex(
      createMockEmbedder({
        "restore power": unitVec(21, 1),
      })
    );

    // Low confidence (< 0.50) -> none
    const lowRes = await resolveUtterance("restore power", "en", restoreSnap, {
      embeddingIndex: index,
      llmClient: async () => ({
        actions: [{ id: "RESTORE_SUPPLY", confidence: 0.42 }],
        needsClarification: true,
      }),
      cache: new Map(),
    });
    expect(lowRes.status).toBe("none");

    // High-risk at 0.92 (< 0.95) -> MUST ask confirmation
    const midHighRes = await resolveUtterance(
      "restore power",
      "en",
      restoreSnap,
      {
        embeddingIndex: index,
        llmClient: async () => ({
          actions: [{ id: "RESTORE_SUPPLY", confidence: 0.92 }],
          needsClarification: false,
        }),
        cache: new Map(),
      }
    );
    expect(midHighRes.status).toBe("confirm");
    expect(midHighRes.confirmStep?.id).toBe("RESTORE_SUPPLY");
    expect(ACTION_BY_ID.RESTORE_SUPPLY.risk).toBe("high");

    // High-risk at 0.96 (>= 0.95) -> executes directly
    const highConfRes = await resolveUtterance(
      "restore power",
      "en",
      restoreSnap,
      {
        embeddingIndex: index,
        llmClient: async () => ({
          actions: [{ id: "RESTORE_SUPPLY", confidence: 0.96 }],
          needsClarification: false,
        }),
        cache: new Map(),
      }
    );
    expect(highConfRes.status).toBe("resolved");
    expect(highConfRes.executeSteps[0].id).toBe("RESTORE_SUPPLY");

    // Medium/Low-risk in 0.50..0.80 band -> asks confirmation
    const verifySnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
    ]);
    const confirmBandRes = await resolveUtterance(
      "maybe check voltage",
      "en",
      verifySnap,
      {
        embeddingIndex: new ActionEmbeddingIndex(createMockEmbedder({})),
        llmClient: async () => ({
          actions: [{ id: "TEST_VOLTAGE", confidence: 0.65 }],
          needsClarification: false,
        }),
        cache: new Map(),
      }
    );
    expect(confirmBandRes.status).toBe("confirm");
    expect(confirmBandRes.confirmStep?.id).toBe("TEST_VOLTAGE");
  });

  it("handles LLM timeouts and falls back to embedding (>= 0.50 with confirm) or tap chips", async () => {
    const verifySnap = snapshotAt([
      { id: "ANSWER_CALL" },
      { id: "ASK_BURNING_SMELL" },
      { id: "START_JOB" },
      { id: "PICK_ITEM", parameters: { item: "gloves" } },
      { id: "PICK_ITEM", parameters: { item: "tester" } },
      { id: "LEAVE" },
      { id: "OPEN_BOARD" },
      { id: "WARN_FAMILY" },
      { id: "ISOLATE_MAIN" },
      { id: "PLACE_LOCKOUT_TAG" },
    ]);

    // Embedding score ~0.58 -> below accept threshold (0.65), falls through to LLM,
    // LLM times out -> falls back to embedding with confirmation!
    const index = new ActionEmbeddingIndex(
      createMockEmbedder({
        "check volts": unitVec(8, 0.58, 22, 0.81),
      })
    );

    const timeoutLlm: LlmClient = async () => ({
      actions: [],
      needsClarification: false,
      llmMs: 1500,
      error: "LLM_TIMEOUT",
    });

    const fallbackRes = await resolveUtterance(
      "check volts",
      "en",
      verifySnap,
      {
        embeddingIndex: index,
        llmClient: timeoutLlm,
        cache: new Map(),
      }
    );
    expect(fallbackRes.path).toBe("fallback_embedding");
    expect(fallbackRes.status).toBe("confirm");
    expect(fallbackRes.confirmStep?.id).toBe("TEST_VOLTAGE");
    expect(fallbackRes.fallbackNotice).toBeTruthy();

    // When embeddings fail to load, goes straight to LLM
    const brokenIndex = new ActionEmbeddingIndex(
      createMockEmbedder({}, { shouldThrow: true })
    );
    const llmRecoverRes = await resolveUtterance(
      "check volts",
      "en",
      verifySnap,
      {
        embeddingIndex: brokenIndex,
        llmClient: async () => ({
          actions: [{ id: "TEST_VOLTAGE", confidence: 0.88 }],
          needsClarification: false,
        }),
        cache: new Map(),
      }
    );
    expect(llmRecoverRes.path).toBe("llm");
    expect(llmRecoverRes.status).toBe("resolved");
    expect(llmRecoverRes.executeSteps[0].id).toBe("TEST_VOLTAGE");

    // When both embeddings and network/LLM fail, degrades gracefully to tap chips
    const bothDownRes = await resolveUtterance(
      "check volts",
      "en",
      verifySnap,
      {
        embeddingIndex: brokenIndex,
        llmClient: timeoutLlm,
        cache: new Map(),
        simulation: { networkDown: true },
      }
    );
    expect(bothDownRes.status).toBe("none");
    expect(bothDownRes.fallbackNotice).toContain("tap chips");
  });
});
