import {
  AestheticTier,
  FacialScanResult,
  OverallScoreSummary,
  PhysiqueScanResult,
  PotentialDriver,
  ScoringRubricConfig,
  TenTierThresholds,
  TierSegmentSpec,
  UserProfile,
} from "@/types";

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function formatScore2(v: number | null | undefined): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  return v.toFixed(2);
}

/**
 * Builds the 10 ordered subjective internet-culture aesthetic segments
 * from lowest (index 0: Untapped Baseline) to highest (index 9: True Adam).
 */
export function buildTierSegments(t: TenTierThresholds): TierSegmentSpec[] {
  return [
    {
      index: 0,
      tier: "Untapped Baseline",
      shortLabel: "Base",
      minScore: 0,
      maxScore: round2(t.sub4 - 0.01),
      color: "#8E847C",
      softBg: "rgba(142, 132, 124, 0.14)",
      description:
        "Starting baseline with massive room for visible transformation through posture correction, grooming framing, and lean upper-body training.",
    },
    {
      index: 1,
      tier: "Sub-4",
      shortLabel: "Sub-4",
      minScore: t.sub4,
      maxScore: round2(t.sub5 - 0.01),
      color: "#9A5248",
      softBg: "rgba(154, 82, 72, 0.16)",
      description:
        "Early foundational stage — optimizing lighting, cervical posture, skincare, and tailored hair/beard framing unlocks rapid tier jumps.",
    },
    {
      index: 2,
      tier: "Sub-5",
      shortLabel: "Sub-5",
      minScore: t.sub5,
      maxScore: round2(t.ltn - 0.01),
      color: "#B4593E",
      softBg: "rgba(180, 89, 62, 0.16)",
      description:
        "Approaching average baseline with clear, high-ROI gains available in V-taper training, posture alignment, and facial framing.",
    },
    {
      index: 3,
      tier: "Low-Tier Normie (LTN)",
      shortLabel: "LTN",
      minScore: t.ltn,
      maxScore: round2(t.mtn - 0.01),
      color: "#CA6736",
      softBg: "rgba(202, 103, 54, 0.16)",
      description:
        "Everyday baseline presentation — structured grooming, leaner facial definition, and shoulder-to-waist work reliably push upward.",
    },
    {
      index: 4,
      tier: "Mid-Tier Normie (MTN)",
      shortLabel: "MTN",
      minScore: t.mtn,
      maxScore: round2(t.htn - 0.01),
      color: "#DC7830",
      softBg: "rgba(220, 120, 48, 0.16)",
      description:
        "Solid, balanced everyday aesthetics. Dialing in posture, deltoid/lat width, and clean haircut geometry unlocks High-Tier Normie.",
    },
    {
      index: 5,
      tier: "High-Tier Normie (HTN)",
      shortLabel: "HTN",
      minScore: t.htn,
      maxScore: round2(t.chadlite - 0.01),
      color: "#E88C34",
      softBg: "rgba(232, 140, 52, 0.17)",
      description:
        "Noticeably above-average facial harmony and athletic posture. Fine-tuning V-taper proportions and crisp grooming puts Chadlite in reach.",
    },
    {
      index: 6,
      tier: "Chadlite",
      shortLabel: "Chadlite",
      minScore: t.chadlite,
      maxScore: round2(t.chad - 0.01),
      color: "#F0A442",
      softBg: "rgba(240, 164, 66, 0.17)",
      description:
        "Strong angular framing, clean symmetry, and athletic upper-body proportions that stand out immediately in everyday settings.",
    },
    {
      index: 7,
      tier: "Chad",
      shortLabel: "Chad",
      minScore: t.chad,
      maxScore: round2(t.gigachad - 0.01),
      color: "#F4BE62",
      softBg: "rgba(244, 190, 98, 0.17)",
      description:
        "Elite facial harmony, sharp mandibular framing, crisp V-taper silhouette, and commanding upright posture.",
    },
    {
      index: 8,
      tier: "Gigachad",
      shortLabel: "Gigachad",
      minScore: t.gigachad,
      maxScore: round2(t.trueAdam - 0.01),
      color: "#F6D992",
      softBg: "rgba(246, 217, 146, 0.18)",
      description:
        "Rare top-percentile synergy across symmetry, facial proportions, athletic V-taper, and textbook cervical alignment.",
    },
    {
      index: 9,
      tier: "True Adam",
      shortLabel: "True Adam",
      minScore: t.trueAdam,
      maxScore: 100,
      color: "#FAF0D7",
      softBg: "rgba(250, 240, 215, 0.18)",
      description:
        "Apex mathematical harmony under your active subjective rubric — near-ideal proportions across every measured axis.",
    },
  ];
}

export function classifyTier(
  score: number,
  thresholds: TenTierThresholds
): TierSegmentSpec {
  const segments = buildTierSegments(thresholds);
  for (let i = segments.length - 1; i >= 0; i--) {
    if (score >= segments[i].minScore) {
      return segments[i];
    }
  }
  return segments[0];
}

interface ModifiabilityModel {
  key: keyof ScoringRubricConfig["weights"];
  label: string;
  category: "facial" | "physique" | "posture";
  ceiling: number;
  /** Fraction of (ceiling - current) realistically achievable via non-surgical optimization */
  modifiability: number;
  actionSummary: string;
}

const MODIFIABILITY_MODELS: ModifiabilityModel[] = [
  {
    key: "posture",
    label: "Posture & Cervical Stack",
    category: "posture",
    ceiling: 97.5,
    modifiability: 0.85,
    actionSummary:
      "Daily chin tucks, wall angels, and upper-back strengthening recover ~85% of posture gap.",
  },
  {
    key: "groomingPresentation",
    label: "Grooming, Skincare & Framing",
    category: "facial",
    ceiling: 96.5,
    modifiability: 0.82,
    actionSummary:
      "Precision haircut geometry, brow/beard grooming, skin hydration, and poised presentation.",
  },
  {
    key: "physiquePresentation",
    label: "Upper-Body Physique Conditioning",
    category: "physique",
    ceiling: 96.0,
    modifiability: 0.78,
    actionSummary:
      "Progressive hypertrophy on deltoids, upper back, and chest paired with steady lean composition.",
  },
  {
    key: "vTaper",
    label: "V-Taper Silhouette Ratio",
    category: "physique",
    ceiling: 96.0,
    modifiability: 0.75,
    actionSummary:
      "Lateral deltoid + wide-lat development alongside waist tapering directly boosts shoulder-to-waist ratio.",
  },
  {
    key: "facialAesthetics",
    label: "Facial Definition & Soft-Tissue Framing",
    category: "facial",
    ceiling: 96.0,
    modifiability: 0.36,
    actionSummary:
      "Leaner body composition, lower water retention, and jaw-accentuating hair/stubble lines.",
  },
  {
    key: "facialHarmony",
    label: "Visual Proportion Framing",
    category: "facial",
    ceiling: 95.0,
    modifiability: 0.26,
    actionSummary:
      "Hairstyle crown/side volume and eyewear geometry optically balance facial thirds & length ratios.",
  },
  {
    key: "facialSymmetry",
    label: "Muscular & Postural Symmetry",
    category: "facial",
    ceiling: 97.0,
    modifiability: 0.22,
    actionSummary:
      "Balanced chewing habits, neck mobility, and neutral head posture reduce subtle soft-tissue tilt.",
  },
];

/**
 * Computes the overall 2-decimal composite score (/100.00), 10-segment tier placement,
 * AND mathematically modeled Potential Score ("what you can realistically become")
 * by weighting each component's structural vs modifiable upside.
 */
export function computeOverallSummary(
  facialScan: FacialScanResult | null,
  physiqueScan: PhysiqueScanResult | null,
  rubric: ScoringRubricConfig
): OverallScoreSummary {
  const w = rubric.weights;
  const segments = buildTierSegments(rubric.thresholds);

  const scoreByKey: Partial<Record<keyof ScoringRubricConfig["weights"], number>> =
    {};

  if (facialScan) {
    scoreByKey.facialAesthetics = facialScan.scores.facialAesthetics;
    scoreByKey.facialHarmony = facialScan.scores.facialHarmony;
    scoreByKey.facialSymmetry = facialScan.scores.facialSymmetry;
    scoreByKey.groomingPresentation = facialScan.scores.groomingPresentation;
  }

  if (physiqueScan) {
    scoreByKey.physiquePresentation = physiqueScan.scores.physiquePresentation;
    scoreByKey.vTaper = physiqueScan.scores.vTaper;
    scoreByKey.posture = physiqueScan.scores.posture;
  }

  let totalWeight = 0;
  let weightedSum = 0;
  let weightedPotentialSum = 0;
  const rawDrivers: PotentialDriver[] = [];

  for (const model of MODIFIABILITY_MODELS) {
    const cur = scoreByKey[model.key];
    const weight = w[model.key];
    if (typeof cur !== "number" || weight <= 0) continue;

    totalWeight += weight;
    weightedSum += cur * weight;

    // Mathematical modifiable upside:
    // potential_i = cur_i + modifiability_i * max(0, ceiling_i - cur_i)
    const gap = Math.max(0, model.ceiling - cur);
    const achievableGain = gap * model.modifiability;
    const pot = Math.min(99.5, cur + achievableGain);
    weightedPotentialSum += pot * weight;

    rawDrivers.push({
      id: model.key,
      label: model.label,
      category: model.category,
      estimatedGainPts: achievableGain * weight, // divided by totalWeight below
      modifiabilityPct: Math.round(model.modifiability * 100),
      actionSummary: model.actionSummary,
    });
  }

  const overallScore =
    totalWeight > 0 ? round2(weightedSum / totalWeight) : 0;

  let potentialScore =
    totalWeight > 0 ? round2(weightedPotentialSum / totalWeight) : 0;

  // Ensure potential is never below current score and capped at 99.50
  potentialScore = round2(Math.min(99.5, Math.max(overallScore, potentialScore)));
  const potentialGain = round2(potentialScore - overallScore);

  const potentialDrivers = rawDrivers
    .map((d) => ({
      ...d,
      estimatedGainPts:
        totalWeight > 0 ? round2(d.estimatedGainPts / totalWeight) : 0,
    }))
    .filter((d) => d.estimatedGainPts >= 0.05)
    .sort((a, b) => b.estimatedGainPts - a.estimatedGainPts);

  const facialComposite = facialScan
    ? round2(
        facialScan.scores.facialAesthetics * 0.35 +
          facialScan.scores.facialHarmony * 0.3 +
          facialScan.scores.facialSymmetry * 0.2 +
          facialScan.scores.groomingPresentation * 0.15
      )
    : null;

  const physiqueComposite = physiqueScan
    ? round2(
        physiqueScan.scores.physiquePresentation * 0.55 +
          physiqueScan.scores.vTaper * 0.45
      )
    : null;

  const postureComposite = physiqueScan
    ? round2(physiqueScan.scores.posture)
    : null;

  const currentSpec = classifyTier(overallScore, rubric.thresholds);
  const potentialSpec = classifyTier(potentialScore, rubric.thresholds);

  return {
    overallScore,
    tier: currentSpec.tier,
    tierIndex: currentSpec.index,
    tierColor: currentSpec.color,
    tierDescription: currentSpec.description,
    potentialScore,
    potentialTier: potentialSpec.tier,
    potentialTierIndex: potentialSpec.index,
    potentialGain,
    potentialDrivers,
    segments,
    facialComposite,
    physiqueComposite,
    postureComposite,
    hasFacial: Boolean(facialScan),
    hasPhysique: Boolean(physiqueScan),
    breakdown: {
      facialAesthetics: facialScan ? round2(facialScan.scores.facialAesthetics) : null,
      facialHarmony: facialScan ? round2(facialScan.scores.facialHarmony) : null,
      facialSymmetry: facialScan ? round2(facialScan.scores.facialSymmetry) : null,
      groomingPresentation: facialScan
        ? round2(facialScan.scores.groomingPresentation)
        : null,
      physiquePresentation: physiqueScan
        ? round2(physiqueScan.scores.physiquePresentation)
        : null,
      vTaper: physiqueScan ? round2(physiqueScan.scores.vTaper) : null,
      posture: physiqueScan ? round2(physiqueScan.scores.posture) : null,
    },
  };
}

/**
 * Evaluates whether two scans have substantially different lighting or image quality
 * so Progress Tracking can display an honest comparability warning.
 */
export function checkScanComparability(
  current: { averageQuality: number; averageLighting: number },
  previous: { averageQuality: number; averageLighting: number }
): { comparable: boolean; warning: string | null } {
  const lightingDelta = Math.abs(current.averageLighting - previous.averageLighting);
  const qualityDelta = Math.abs(current.averageQuality - previous.averageQuality);

  if (lightingDelta > 38 && qualityDelta > 18) {
    return {
      comparable: false,
      warning: `Scan lighting (${Math.round(previous.averageLighting)} vs ${Math.round(current.averageLighting)} lum) and capture quality (${previous.averageQuality} vs ${current.averageQuality}) differ substantially. Treat metric changes with caution.`,
    };
  }
  if (lightingDelta > 38) {
    return {
      comparable: false,
      warning: `Lighting brightness shifted significantly between scans (${Math.round(previous.averageLighting)} vs ${Math.round(current.averageLighting)} lum), which can influence landmark placement.`,
    };
  }
  if (qualityDelta > 18) {
    return {
      comparable: false,
      warning: `Capture quality differed noticeably between scans (${previous.averageQuality}/100 vs ${current.averageQuality}/100). Re-scan in consistent conditions for reliable trend tracking.`,
    };
  }
  return { comparable: true, warning: null };
}

/**
 * Computes profile completion percentage based on core + optional measurements.
 */
export function computeProfileCompletion(profile: UserProfile | null): number {
  if (!profile) return 0;
  let points = 0;
  const maxPoints = 8;
  if (profile.displayName.trim()) points++;
  if (profile.age > 0) points++;
  if (profile.heightCm > 0) points++;
  if (profile.weightKg) points++;
  if (profile.shoulderCircumferenceCm) points++;
  if (profile.chestCircumferenceCm) points++;
  if (profile.waistCircumferenceCm) points++;
  if (profile.armCircumferenceCm || profile.armSpanCm) points++;
  return Math.round((points / maxPoints) * 100);
}
