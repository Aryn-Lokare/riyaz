export const DEMO_COOKIE_NAME = "riyaz_demo_user";
const DEMO_PROFILE_KEY = "riyaz_demo_profile_v1";

export type DemoProfile = {
  full_name: string;
  spoken_languages: string[];
  spoken_language: string;
  mic_tested: boolean;
  onboarding_completed: boolean;
};

const DEFAULT_DEMO_PROFILE: DemoProfile = {
  full_name: "Demo Learner",
  spoken_languages: ["en", "hi"],
  spoken_language: "en",
  mic_tested: false,
  onboarding_completed: true,
};

export function isDemoSessionClient(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((c) => c.trim().startsWith(`${DEMO_COOKIE_NAME}=1`));
}

export function startDemoSession(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${DEMO_COOKIE_NAME}=1; path=/; max-age=604800; SameSite=Lax`;
  try {
    if (!localStorage.getItem(DEMO_PROFILE_KEY)) {
      localStorage.setItem(
        DEMO_PROFILE_KEY,
        JSON.stringify(DEFAULT_DEMO_PROFILE)
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function clearDemoSession(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${DEMO_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function getDemoProfile(): DemoProfile {
  if (typeof window === "undefined") return DEFAULT_DEMO_PROFILE;
  try {
    const raw = localStorage.getItem(DEMO_PROFILE_KEY);
    if (!raw) return DEFAULT_DEMO_PROFILE;
    const parsed = JSON.parse(raw) as Partial<DemoProfile>;
    return {
      ...DEFAULT_DEMO_PROFILE,
      ...parsed,
      spoken_languages:
        Array.isArray(parsed.spoken_languages) &&
        parsed.spoken_languages.length > 0
          ? parsed.spoken_languages
          : DEFAULT_DEMO_PROFILE.spoken_languages,
    };
  } catch {
    return DEFAULT_DEMO_PROFILE;
  }
}

export function updateDemoProfile(partial: Partial<DemoProfile>): DemoProfile {
  const next = { ...getDemoProfile(), ...partial };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
