import { ACTION_REGISTRY, type ActionDefinition, type ActionId } from "./actions";

export const DEFAULT_EMBEDDING_MODEL =
  "Xenova/paraphrase-multilingual-MiniLM-L12-v2";

export const DEFAULT_EMBEDDING_HIGH = 0.65;
export const DEFAULT_EMBEDDING_MARGIN = 0.08;

export type EmbeddingCandidate = {
  key: string;
  action: ActionDefinition;
  parameters?: Record<string, string>;
  text: string;
};

export type EmbeddingMatch = {
  id: ActionId;
  parameters?: Record<string, string>;
  score: number;
  confidence: number;
};

export type EmbeddingSearchResult = {
  top: EmbeddingMatch | null;
  secondScore: number;
  margin: number;
  ranked: EmbeddingMatch[];
  accepted: boolean;
  embeddingMs: number;
};

export type EmbedderBackend = {
  embed: (texts: string[]) => Promise<number[][]>;
  isReady: () => boolean;
};

type FeatureExtractorOutput = {
  data: Float32Array | number[];
  dims: number[];
};

type FeatureExtractorFn = (
  texts: string | string[],
  options: { pooling: "mean"; normalize: boolean }
) => Promise<FeatureExtractorOutput>;

function candidateKey(
  actionId: ActionId,
  parameters?: Record<string, string>
): string {
  if (!parameters || Object.keys(parameters).length === 0) return actionId;
  const sorted = Object.entries(parameters)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  return `${actionId}:${sorted}`;
}

/** Expand an action into embedding candidates (one per parameter enum combination if parameterized). */
export function buildCandidatesForAction(
  action: ActionDefinition
): EmbeddingCandidate[] {
  if (!action.parameters) {
    return [
      {
        key: candidateKey(action.id),
        action,
        text: action.description,
      },
    ];
  }

  const entries = Object.entries(action.parameters);
  if (entries.length === 0) {
    return [
      {
        key: candidateKey(action.id),
        action,
        text: action.description,
      },
    ];
  }

  const [paramName, values] = entries[0];
  return values.map((val) => {
    const parameters = { [paramName]: val };
    return {
      key: candidateKey(action.id, parameters),
      action,
      parameters,
      text: `${action.description} ${paramName}: ${val}.`,
    };
  });
}

export function buildCandidatesForActions(
  actions: readonly ActionDefinition[]
): EmbeddingCandidate[] {
  return actions.flatMap((action) => buildCandidatesForAction(action));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Calibrate raw cosine similarity + margin into the [0, 1] confidence scale
 * used by the resolver safety gates (>=0.80 accept, 0.50-0.80 confirm, <0.50 none).
 */
export function calibrateEmbeddingConfidence(
  score: number,
  margin: number,
  highThreshold: number,
  marginThreshold: number
): number {
  if (score <= 0.25) return Math.max(0, score * 0.8);
  if (score >= highThreshold && margin >= marginThreshold) {
    const bonus = Math.min(0.14, Math.max(0, (score - highThreshold) * 0.6));
    return Math.min(0.94, 0.8 + bonus);
  }
  // Map [0.35, highThreshold) smoothly into [0.40, 0.78]
  const normalized = (score - 0.35) / Math.max(0.05, highThreshold - 0.35);
  return Math.max(0.2, Math.min(0.78, 0.4 + normalized * 0.38));
}

let extractorPromise: Promise<FeatureExtractorFn> | null = null;
let loadedExtractor: FeatureExtractorFn | null = null;
let loadFailedError: Error | null = null;

async function getFeatureExtractor(): Promise<FeatureExtractorFn> {
  if (loadedExtractor) return loadedExtractor;
  if (loadFailedError) throw loadFailedError;
  if (!extractorPromise) {
    extractorPromise = (async () => {
      try {
        const transformers = await import("@huggingface/transformers");
        const pipe = (await transformers.pipeline(
          "feature-extraction",
          DEFAULT_EMBEDDING_MODEL,
          { dtype: "q8" }
        )) as unknown as FeatureExtractorFn;
        loadedExtractor = pipe;
        return pipe;
      } catch (err) {
        loadFailedError =
          err instanceof Error ? err : new Error("Failed to load embedding model");
        extractorPromise = null;
        throw loadFailedError;
      }
    })();
  }
  return extractorPromise;
}

function splitOutputVectors(output: FeatureExtractorOutput, count: number): number[][] {
  const dim = output.dims[output.dims.length - 1] ?? Math.floor(output.data.length / count);
  const vectors: number[][] = [];
  for (let i = 0; i < count; i += 1) {
    const start = i * dim;
    const vec: number[] = [];
    for (let j = 0; j < dim; j += 1) {
      vec.push(Number(output.data[start + j] ?? 0));
    }
    vectors.push(vec);
  }
  return vectors;
}

export const defaultTransformersEmbedder: EmbedderBackend = {
  isReady: () => loadedExtractor !== null,
  embed: async (texts: string[]) => {
    if (texts.length === 0) return [];
    const extractor = await getFeatureExtractor();
    const out = await extractor(texts, { pooling: "mean", normalize: true });
    return splitOutputVectors(out, texts.length);
  },
};

export function resetDefaultEmbedderForTests(): void {
  extractorPromise = null;
  loadedExtractor = null;
  loadFailedError = null;
}

/**
 * In-memory embedding vector cache & cosine similarity ranker.
 */
export class ActionEmbeddingIndex {
  private readonly vectorCache = new Map<string, number[]>();
  private readonly embedder: EmbedderBackend;

  constructor(embedder: EmbedderBackend = defaultTransformersEmbedder) {
    this.embedder = embedder;
  }

  isModelReady(): boolean {
    return this.embedder.isReady();
  }

  clearCache(): void {
    this.vectorCache.clear();
  }

  /** Pre-compute and cache vectors for all provided actions (defaults to entire ACTION_REGISTRY). */
  async prewarm(
    actions: readonly ActionDefinition[] = ACTION_REGISTRY
  ): Promise<{ cachedCount: number; durationMs: number }> {
    const t0 = performance.now();
    const candidates = buildCandidatesForActions(actions);
    const missing = candidates.filter((c) => !this.vectorCache.has(c.key));
    if (missing.length > 0) {
      const vectors = await this.embedder.embed(missing.map((m) => m.text));
      missing.forEach((cand, idx) => {
        const vec = vectors[idx];
        if (vec && vec.length > 0) {
          this.vectorCache.set(cand.key, vec);
        }
      });
    }
    return {
      cachedCount: this.vectorCache.size,
      durationMs: Math.round(performance.now() - t0),
    };
  }

  async search(
    transcript: string,
    allowedActions: readonly ActionDefinition[],
    options?: {
      highThreshold?: number;
      marginThreshold?: number;
      skipAccept?: boolean;
    }
  ): Promise<EmbeddingSearchResult> {
    const t0 = performance.now();
    const highThreshold = options?.highThreshold ?? DEFAULT_EMBEDDING_HIGH;
    const marginThreshold = options?.marginThreshold ?? DEFAULT_EMBEDDING_MARGIN;

    const candidates = buildCandidatesForActions(allowedActions);
    const missing = candidates.filter((c) => !this.vectorCache.has(c.key));
    if (missing.length > 0) {
      const missingVecs = await this.embedder.embed(missing.map((m) => m.text));
      missing.forEach((cand, idx) => {
        const vec = missingVecs[idx];
        if (vec && vec.length > 0) {
          this.vectorCache.set(cand.key, vec);
        }
      });
    }

    const [queryVec] = await this.embedder.embed([transcript]);
    if (!queryVec || queryVec.length === 0) {
      return {
        top: null,
        secondScore: 0,
        margin: 0,
        ranked: [],
        accepted: false,
        embeddingMs: Math.round(performance.now() - t0),
      };
    }

    const scored = candidates
      .map((cand) => {
        const vec = this.vectorCache.get(cand.key);
        const score = vec ? cosineSimilarity(queryVec, vec) : 0;
        return {
          id: cand.action.id,
          parameters: cand.parameters,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);

    const topRaw = scored[0] ?? null;
    const secondScore = scored[1]?.score ?? 0;
    const margin = topRaw ? topRaw.score - secondScore : 0;

    const ranked: EmbeddingMatch[] = scored.map((entry, idx) => {
      const entryMargin = idx === 0 ? margin : entry.score - (topRaw?.score ?? 0);
      return {
        id: entry.id,
        parameters: entry.parameters,
        score: entry.score,
        confidence: calibrateEmbeddingConfidence(
          entry.score,
          entryMargin,
          highThreshold,
          marginThreshold
        ),
      };
    });

    const top = ranked[0] ?? null;
    const accepted =
      !options?.skipAccept &&
      top !== null &&
      top.score >= highThreshold &&
      margin >= marginThreshold;

    return {
      top,
      secondScore,
      margin,
      ranked,
      accepted,
      embeddingMs: Math.round(performance.now() - t0),
    };
  }
}

export const sharedEmbeddingIndex = new ActionEmbeddingIndex();
