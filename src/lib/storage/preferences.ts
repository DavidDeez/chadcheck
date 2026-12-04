import { AppSettings, ScoringRubricConfig, TenTierThresholds } from "@/types";

const SETTINGS_KEY = "chadcheck_settings_v2";

export const DEFAULT_THRESHOLDS: TenTierThresholds = {
  trueAdam: 95,
  gigachad: 90,
  chad: 84,
  chadlite: 77,
  htn: 69,
  mtn: 60,
  ltn: 50,
  sub5: 40,
  sub4: 28,
};

export const DEFAULT_RUBRIC: ScoringRubricConfig = {
  weights: {
    facialAesthetics: 22,
    facialHarmony: 18,
    facialSymmetry: 15,
    groomingPresentation: 10,
    physiquePresentation: 14,
    vTaper: 11,
    posture: 10,
  },
  thresholds: DEFAULT_THRESHOLDS,
};

export const DEFAULT_SETTINGS: AppSettings = {
  rubric: DEFAULT_RUBRIC,
  ollama: {
    enabled: false,
    endpoint: "http://localhost:11434",
    model: "llama3.2",
  },
  privacy: {
    storeScanThumbnails: false,
    showMethodologyByDefault: false,
  },
};

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      rubric: {
        weights: {
          ...DEFAULT_RUBRIC.weights,
          ...(parsed.rubric?.weights ?? {}),
        },
        thresholds: {
          ...DEFAULT_THRESHOLDS,
          ...(parsed.rubric?.thresholds ?? {}),
        },
      },
      ollama: {
        ...DEFAULT_SETTINGS.ollama,
        ...(parsed.ollama ?? {}),
      },
      privacy: {
        ...DEFAULT_SETTINGS.privacy,
        ...(parsed.privacy ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearPreferences(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SETTINGS_KEY);
    window.localStorage.removeItem("chadcheck_settings_v1");
  } catch {
    // Ignore
  }
}
