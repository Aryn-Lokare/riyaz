export type Speaker = "rajesh" | "meena" | "aarav" | "imran" | "system";

export type DialogueTone = "calm" | "urgent" | "warm" | "warning";

export type DialogueLang = "en" | "hi";

export type DialogueLine = {
  id: string;
  speaker: Speaker;
  en: string;
  /** Hinglish in Roman script, natural spoken tone. */
  hi: string;
  tone?: DialogueTone;
  /** Optional next line id for chained dialogue. */
  after?: string;
};

export type DialogueVariant = {
  en: string;
  hi: string;
};

export type SpeakerConfig = {
  displayName: string;
  portraitPath: string;
  tts: {
    pitch: number;
    rate: number;
  };
};
