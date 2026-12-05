export type DataSourceType = "user_entered" | "cv_estimate" | "calculated_ratio";

export type ConfidenceLevel = "high" | "moderate" | "low";

export type AnalysisCategory = "facial" | "physique" | "posture" | "overall";

/**
 * 10-segment subjective internet-culture aesthetic tier scale (0.00 - 100.00).
 * Strictly entertainment-oriented and configurable in Settings.
 */
export type AestheticTier =
  | "True Adam"
  | "Gigachad"
  | "Chad"
  | "Chadlite"
  | "High-Tier Normie (HTN)"
  | "Mid-Tier Normie (MTN)"
  | "Low-Tier Normie (LTN)"
  | "Sub-5"
  | "Sub-4"
  | "Untapped Baseline";

export interface TierSegmentSpec {
  index: number; // 0 (Untapped Baseline) .. 9 (True Adam)
  tier: AestheticTier;
  shortLabel: string;
  minScore: number;
  maxScore: number;
  color: string;
  softBg: string;
  description: string;
}

export type FacialCaptureAngle =
  | "front"
  | "left_three_quarter"
  | "left_profile"
  | "right_three_quarter"
  | "right_profile"
  | "tilt_up"
  | "tilt_down";

export type PhysiqueCaptureAngle = "front" | "side" | "back";

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type UserGender = "male" | "female";

export interface UserProfile {
  id: string;
  displayName: string;
  gender?: UserGender;
  age: number;
  /** Manually entered height in cm (required; never inferred from camera) */
  heightCm: number;
  weightKg?: number;
  shoulderCircumferenceCm?: number;
  chestCircumferenceCm?: number;
  waistCircumferenceCm?: number;
  hipCircumferenceCm?: number;
  bustCircumferenceCm?: number;
  underbustCircumferenceCm?: number;
  cupSize?: string;
  armCircumferenceCm?: number;
  armSpanCm?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ManualMeasurementEntry {
  id: string;
  recordedAt: string;
  heightCm: number;
  weightKg?: number;
  shoulderCircumferenceCm?: number;
  chestCircumferenceCm?: number;
  waistCircumferenceCm?: number;
  hipCircumferenceCm?: number;
  bustCircumferenceCm?: number;
  cupSize?: string;
  armCircumferenceCm?: number;
  armSpanCm?: number;
  notes?: string;
}

export interface MetricDetail {
  id: string;
  label: string;
  category: AnalysisCategory;
  /** Numeric value for charting and scoring */
  value: number;
  /** Human-readable formatted value (e.g. "1.91", "94.2%", "32.8 / 33.4 / 33.8%") */
  displayValue: string;
  unit?: string;
  /** 0.00-100.00 continuous normalized score (2 decimal precision) */
  normalizedScore: number;
  /** Ideal/reference range for visual bar indicator */
  referenceRange: string;
  /** 0-100 position on the visual gauge bar */
  gaugePosition: number;
  confidence: ConfidenceLevel;
  confidenceScore: number; // 0-100
  source: DataSourceType;
  explanation: string;
  methodology: string;
  /** Optional secondary notes (e.g., upper/mid/lower thirds) */
  subValues?: { label: string; value: string }[];
}

export interface FrameQualityMetrics {
  brightness: number; // 0-255 mean luminance
  blurScore: number; // Laplacian variance proxy (higher = sharper)
  stabilityScore: number; // 0-100 (higher = steadier)
  framingScore: number; // 0-100
  overallQuality: number; // 0-100
  warnings: string[];
}

export interface HeadPose {
  yaw: number; // degrees: negative = turning left, positive = turning right
  pitch: number; // degrees: negative = looking down, positive = looking up
  roll: number; // degrees: head tilt
}

export interface CapturedFacialAngle {
  angle: FacialCaptureAngle;
  capturedAt: string;
  framesEvaluated: number;
  bestFrameQuality: FrameQualityMetrics;
  headPose: HeadPose;
  /** Subset / full 478 normalized landmarks from best frame */
  landmarks: NormalizedLandmark[];
  /** Optional thumbnail ONLY if user explicitly enabled storing thumbnails */
  thumbnailDataUrl?: string;
}

export interface VisionAISubScore {
  label: string;
  score: number; // 0-100
  note: string;
}

export interface VisionAIReview {
  provider: "fireworks";
  model: string;
  analyzedAt: string;
  visualScore: number; // 0-100
  subScores: VisionAISubScore[];
  summary: string;
  strengths: string[];
  improvements: string[];
  blendedDelta: number;
}

export interface FacialScanResult {
  id: string;
  profileId: string;
  createdAt: string;
  delegateUsed: "GPU" | "CPU";
  anglesCaptured: FacialCaptureAngle[];
  angleDetails: Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>;
  completenessPct: number; // 0-100
  averageQuality: number; // 0-100
  averageLighting: number; // 0-255
  metrics: MetricDetail[];
  scores: {
    facialAesthetics: number;
    facialHarmony: number;
    facialSymmetry: number;
    groomingPresentation: number;
  };
  visionReview?: VisionAIReview;
}

export interface CapturedPhysiqueAngle {
  angle: PhysiqueCaptureAngle;
  capturedAt: string;
  framesEvaluated: number;
  bestFrameQuality: FrameQualityMetrics;
  landmarks: NormalizedLandmark[];
  thumbnailDataUrl?: string;
}

export interface PhysiqueScanResult {
  id: string;
  profileId: string;
  createdAt: string;
  delegateUsed: "GPU" | "CPU";
  heightCmAtScan: number;
  anglesCaptured: PhysiqueCaptureAngle[];
  angleDetails: Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>;
  completenessPct: number;
  averageQuality: number;
  averageLighting: number;
  metrics: MetricDetail[];
  postureMetrics: MetricDetail[];
  heightNormalizedMetrics: MetricDetail[];
  scores: {
    physiquePresentation: number;
    vTaper: number;
    posture: number;
    upperBodySymmetry: number;
  };
  visionReview?: VisionAIReview;
}

export interface TenTierThresholds {
  trueAdam: number; // Segment 10: >= 95.00
  gigachad: number; // Segment 9:  >= 90.00
  chad: number; // Segment 8:      >= 84.00
  chadlite: number; // Segment 7:  >= 77.00
  htn: number; // Segment 6:       >= 69.00
  mtn: number; // Segment 5:       >= 60.00
  ltn: number; // Segment 4:       >= 50.00
  sub5: number; // Segment 3:      >= 40.00
  sub4: number; // Segment 2:      >= 28.00
  // Segment 1 (Untapped Baseline): < sub4
}

export interface ScoringRubricConfig {
  weights: {
    facialAesthetics: number;
    facialHarmony: number;
    facialSymmetry: number;
    groomingPresentation: number;
    physiquePresentation: number;
    vTaper: number;
    posture: number;
  };
  thresholds: TenTierThresholds;
}

export interface OllamaConfig {
  enabled: boolean;
  endpoint: string; // e.g., http://localhost:11434
  model: string; // e.g., llama3.2
}

export interface PrivacySettings {
  /** Off by default — never store raw facial/body thumbnails unless user explicitly opts in */
  storeScanThumbnails: boolean;
  showMethodologyByDefault: boolean;
}

export interface AppSettings {
  rubric: ScoringRubricConfig;
  ollama: OllamaConfig;
  privacy: PrivacySettings;
}

export interface PotentialDriver {
  id: string;
  label: string;
  category: AnalysisCategory;
  /** Exact weighted contribution to overall /100 score (2 decimal places) */
  estimatedGainPts: number;
  modifiabilityPct: number;
  actionSummary: string;
}

export interface OverallScoreSummary {
  /** Exact composite score out of 100.00 with 2 decimal precision */
  overallScore: number;
  tier: AestheticTier;
  tierIndex: number; // 0..9 across the 10 segments
  tierColor: string;
  tierDescription: string;
  /** Mathematically estimated realistic ceiling score (0.00 - 100.00, 2 decimals) */
  potentialScore: number;
  potentialTier: AestheticTier;
  potentialTierIndex: number; // 0..9
  potentialGain: number; // potentialScore - overallScore (2 decimals)
  potentialDrivers: PotentialDriver[];
  /** All 10 configured segments for visual rendering */
  segments: TierSegmentSpec[];
  facialComposite: number | null;
  physiqueComposite: number | null;
  postureComposite: number | null;
  hasFacial: boolean;
  hasPhysique: boolean;
  breakdown: {
    facialAesthetics: number | null;
    facialHarmony: number | null;
    facialSymmetry: number | null;
    groomingPresentation: number | null;
    physiquePresentation: number | null;
    vTaper: number | null;
    posture: number | null;
  };
}

export interface AIInsightBundle {
  generatedAt: string;
  source: "ollama" | "deterministic";
  modelName?: string;
  summary: string;
  positiveObservations: string[];
  areasOfImprovement: string[];
  groomingAndStyleTips: string[];
  physiqueAndPosturePlan: string[];
  progressSummary?: string;
}
