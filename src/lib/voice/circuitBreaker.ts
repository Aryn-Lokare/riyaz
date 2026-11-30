type ProviderState = {
  failures: number;
  openUntil: number;
};

const states = new Map<string, ProviderState>();

const FAILURE_THRESHOLD = 2;
const COOLDOWN_MS = 45_000;

export function canUseProvider(name: string): boolean {
  const state = states.get(name);
  if (!state) return true;
  if (Date.now() >= state.openUntil) {
    states.delete(name);
    return true;
  }
  return state.failures < FAILURE_THRESHOLD;
}

export function recordProviderSuccess(name: string): void {
  states.delete(name);
}

export function recordProviderFailure(name: string): void {
  const prev = states.get(name) ?? { failures: 0, openUntil: 0 };
  const failures = prev.failures + 1;
  states.set(name, {
    failures,
    openUntil: failures >= FAILURE_THRESHOLD ? Date.now() + COOLDOWN_MS : 0,
  });
}
