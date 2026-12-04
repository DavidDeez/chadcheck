import {
  AIInsightBundle,
  FacialScanResult,
  OllamaConfig,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";
import { generateDeterministicInsights } from "./deterministic";

export interface OllamaConnectionStatus {
  reachable: boolean;
  models: string[];
  error?: string;
}

/**
 * Checks whether a local Ollama daemon is running and reachable from the browser.
 * Note: Ollama requires OLLAMA_ORIGINS="*" (or the app's origin) when accessed from a web app.
 */
export async function testOllamaConnection(
  endpoint: string
): Promise<OllamaConnectionStatus> {
  const base = endpoint.replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${base}/api/tags`, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        reachable: false,
        models: [],
        error: `Ollama returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      models?: { name: string }[];
    };
    const models = (data.models ?? []).map((m) => m.name);
    return { reachable: true, models };
  } catch (err) {
    clearTimeout(timer);
    const msg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Connection timed out after 3.5s. Make sure Ollama is running locally."
          : `Unable to reach ${base}. Ensure Ollama is running with OLLAMA_ORIGINS="*" enabled.`
        : "Unable to connect to local Ollama instance.";
    return { reachable: false, models: [], error: msg };
  }
}

/**
 * Generates grounded explanations and constructive recommendations via a local Ollama model.
 * Strictly passes ONLY already-computed CV metrics & user-entered values, instructing the LLM
 * never to invent measurements or override scores. Automatically falls back to deterministic
 * insights if Ollama is disabled or unavailable.
 */
export async function generateAIInsights(params: {
  config: OllamaConfig;
  profile: UserProfile | null;
  facialScan: FacialScanResult | null;
  previousFacialScan?: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
  previousPhysiqueScan?: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
}): Promise<AIInsightBundle> {
  const fallback = generateDeterministicInsights(params);
  if (!params.config.enabled || !params.config.endpoint || !params.config.model) {
    return fallback;
  }

  const base = params.config.endpoint.replace(/\/+$/, "");

  const groundedMetrics = {
    userHeightCm: params.profile?.heightCm ?? null,
    overallScore: `${params.summary.overallScore.toFixed(2)} / 100.00`,
    currentTier: `${params.summary.tier} (Segment ${params.summary.tierIndex + 1}/10)`,
    potentialScore: `${params.summary.potentialScore.toFixed(2)} / 100.00`,
    potentialTier: params.summary.potentialTier,
    potentialGainPts: `+${params.summary.potentialGain.toFixed(2)}`,
    facialMetrics:
      params.facialScan?.metrics.map((m) => ({
        name: m.label,
        value: m.displayValue,
        reference: m.referenceRange,
        score: m.normalizedScore,
      })) ?? [],
    physiqueMetrics:
      params.physiqueScan?.metrics.map((m) => ({
        name: m.label,
        value: m.displayValue,
        reference: m.referenceRange,
        score: m.normalizedScore,
      })) ?? [],
    postureMetrics:
      params.physiqueScan?.postureMetrics.map((m) => ({
        name: m.label,
        value: m.displayValue,
        reference: m.referenceRange,
        score: m.normalizedScore,
      })) ?? [],
  };

  const systemPrompt = [
    "You are a constructive, scientifically grounded grooming, posture, and fitness presentation coach inside ChadCheck.",
    "STRICT RULES:",
    "1. NEVER invent measurements, body-fat percentages, or override the provided computer-vision numbers.",
    "2. NEVER mention race, ethnicity, or use humiliating/insulting language.",
    "3. Keep advice friendly, practical, and actionable.",
    "4. Respond strictly as valid JSON matching this exact schema:",
    '{"summary": string, "positiveObservations": string[], "areasOfImprovement": string[], "groomingAndStyleTips": string[], "physiqueAndPosturePlan": string[]}',
  ].join("\n");

  const userPrompt = `Analyze these measured local computer-vision metrics and return concise JSON guidance:\n${JSON.stringify(
    groundedMetrics,
    null,
    2
  )}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(`${base}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: params.config.model,
        system: systemPrompt,
        prompt: userPrompt,
        stream: false,
        format: "json",
      }),
    });
    clearTimeout(timer);

    if (!res.ok) return fallback;
    const data = (await res.json()) as { response?: string };
    if (!data.response) return fallback;

    const parsed = JSON.parse(data.response) as Partial<AIInsightBundle>;
    if (!parsed.summary || !Array.isArray(parsed.positiveObservations)) {
      return fallback;
    }

    return {
      generatedAt: new Date().toISOString(),
      source: "ollama",
      modelName: params.config.model,
      summary: String(parsed.summary),
      positiveObservations: parsed.positiveObservations.slice(0, 4).map(String),
      areasOfImprovement: (parsed.areasOfImprovement ?? fallback.areasOfImprovement)
        .slice(0, 4)
        .map(String),
      groomingAndStyleTips: (
        parsed.groomingAndStyleTips ?? fallback.groomingAndStyleTips
      )
        .slice(0, 4)
        .map(String),
      physiqueAndPosturePlan: (
        parsed.physiqueAndPosturePlan ?? fallback.physiqueAndPosturePlan
      )
        .slice(0, 4)
        .map(String),
      progressSummary: fallback.progressSummary,
    };
  } catch {
    clearTimeout(timer);
    return fallback;
  }
}
