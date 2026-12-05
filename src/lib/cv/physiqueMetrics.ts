import {
  CapturedPhysiqueAngle,
  ConfidenceLevel,
  MetricDetail,
  NormalizedLandmark,
  PhysiqueCaptureAngle,
  UserProfile,
} from "@/types";

/**
 * MediaPipe 33-landmark Pose indices for upper-body and posture geometry.
 */
const POSE = {
  NOSE: 0,
  EAR_LEFT: 7,
  EAR_RIGHT: 8,
  SHOULDER_LEFT: 11,
  SHOULDER_RIGHT: 12,
  ELBOW_LEFT: 13,
  ELBOW_RIGHT: 14,
  WRIST_LEFT: 15,
  WRIST_RIGHT: 16,
  HIP_LEFT: 23,
  HIP_RIGHT: 24,
};

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function toConfidence(score: number): ConfidenceLevel {
  if (score >= 76) return "high";
  if (score >= 54) return "moderate";
  return "low";
}

/**
 * Continuous plateau-Gaussian scoring kernel (0.00 - 100.00, 2 decimal precision).
 */
function rangeScore(
  value: number,
  idealMin: number,
  idealMax: number,
  falloff: number
): number {
  const center = (idealMin + idealMax) / 2;
  const half = Math.max(0.0001, (idealMax - idealMin) / 2);
  if (value >= idealMin && value <= idealMax) {
    const z = (value - center) / half;
    return round2(90 + 10 * Math.exp(-0.5 * z * z));
  }
  const dist = value < idealMin ? idealMin - value : value - idealMax;
  const sigma = Math.max(0.0001, falloff * 0.78);
  return round2(clamp(18 + 72 * Math.exp(-0.5 * (dist / sigma) ** 2), 18, 90));
}

function avgVisibility(lms: NormalizedLandmark[], indices: number[]): number {
  let sum = 0;
  let count = 0;
  for (const idx of indices) {
    const lm = lms[idx];
    if (lm) {
      sum += lm.visibility ?? 0.75;
      count++;
    }
  }
  return count > 0 ? sum / count : 0.6;
}

export interface ComputedPhysiqueAnalysis {
  metrics: MetricDetail[];
  postureMetrics: MetricDetail[];
  heightNormalizedMetrics: MetricDetail[];
  scores: {
    physiquePresentation: number;
    vTaper: number;
    posture: number;
    upperBodySymmetry: number;
  };
}

/**
 * Deterministic upper-body physique, posture, and height-normalized proportion engine.
 * Explicitly separates visual CV estimates from user-entered physical measurements,
 * and never claims to measure body-fat %, muscle mass, or true tape circumferences from a camera.
 */
export function computePhysiqueAnalysis(
  angleDetails: Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>,
  profile: UserProfile
): ComputedPhysiqueAnalysis {
  const isFemale = profile.gender === "female";
  const front = angleDetails.front ?? angleDetails.back ?? angleDetails.side;
  if (!front || front.landmarks.length < 25) {
    throw new Error(
      "Insufficient upper-body pose landmarks captured. Ensure shoulders, arms, and hips are visible."
    );
  }

  const f = front.landmarks;
  const side = angleDetails.side?.landmarks;
  const back = angleDetails.back?.landmarks;

  const coreVis = avgVisibility(f, [
    POSE.SHOULDER_LEFT,
    POSE.SHOULDER_RIGHT,
    POSE.ELBOW_LEFT,
    POSE.ELBOW_RIGHT,
    POSE.HIP_LEFT,
    POSE.HIP_RIGHT,
  ]);
  const baseConf = Math.round(
    clamp(front.bestFrameQuality.overallQuality * 0.55 + coreVis * 45, 42, 93)
  );

  // Key frontal anatomical vectors
  const shoulderSpan = Math.max(
    0.001,
    dist2D(f[POSE.SHOULDER_LEFT], f[POSE.SHOULDER_RIGHT])
  );
  const hipSpan = Math.max(0.001, dist2D(f[POSE.HIP_LEFT], f[POSE.HIP_RIGHT]));

  const shoulderMid = {
    x: (f[POSE.SHOULDER_LEFT].x + f[POSE.SHOULDER_RIGHT].x) / 2,
    y: (f[POSE.SHOULDER_LEFT].y + f[POSE.SHOULDER_RIGHT].y) / 2,
    z: (f[POSE.SHOULDER_LEFT].z + f[POSE.SHOULDER_RIGHT].z) / 2,
  };
  const hipMid = {
    x: (f[POSE.HIP_LEFT].x + f[POSE.HIP_RIGHT].x) / 2,
    y: (f[POSE.HIP_LEFT].y + f[POSE.HIP_RIGHT].y) / 2,
    z: (f[POSE.HIP_LEFT].z + f[POSE.HIP_RIGHT].z) / 2,
  };
  const torsoLength = Math.max(0.001, dist2D(shoulderMid, hipMid));

  // Average front & back shoulder-to-hip ratio if back view was also captured
  let shoulderToWaistVisual = shoulderSpan / hipSpan;
  if (back && back.length >= 25) {
    const backShoulder = dist2D(back[POSE.SHOULDER_LEFT], back[POSE.SHOULDER_RIGHT]);
    const backHip = Math.max(0.001, dist2D(back[POSE.HIP_LEFT], back[POSE.HIP_RIGHT]));
    shoulderToWaistVisual = (shoulderToWaistVisual + backShoulder / backHip) / 2;
  }
  shoulderToWaistVisual = Math.round(shoulderToWaistVisual * 100) / 100;

  // Shoulder-to-torso ratio (biacromial visual width / vertical torso height)
  const shoulderToTorsoRatio =
    Math.round((shoulderSpan / torsoLength) * 100) / 100;

  // Arm-to-torso proportion (mean upper-limb reach / torso height)
  const leftArm =
    dist2D(f[POSE.SHOULDER_LEFT], f[POSE.ELBOW_LEFT]) +
    dist2D(f[POSE.ELBOW_LEFT], f[POSE.WRIST_LEFT]);
  const rightArm =
    dist2D(f[POSE.SHOULDER_RIGHT], f[POSE.ELBOW_RIGHT]) +
    dist2D(f[POSE.ELBOW_RIGHT], f[POSE.WRIST_RIGHT]);
  const meanArmLength = (leftArm + rightArm) / 2;
  const armToTorsoRatio = Math.round((meanArmLength / torsoLength) * 100) / 100;

  // Left-right shoulder symmetry (vertical drop angle + arm length balance)
  const shoulderTiltDeg = Math.abs(
    (Math.atan2(
      f[POSE.SHOULDER_LEFT].y - f[POSE.SHOULDER_RIGHT].y,
      f[POSE.SHOULDER_LEFT].x - f[POSE.SHOULDER_RIGHT].x
    ) *
      180) /
      Math.PI
  );
  // Normalize angle around 0 or 180 depending on left/right screen ordering
  const shoulderLevelErrorDeg = Math.round(
    Math.min(shoulderTiltDeg, Math.abs(180 - shoulderTiltDeg)) * 10
  ) / 10;

  const armLengthSymmetry =
    1 - Math.abs(leftArm - rightArm) / Math.max(0.001, meanArmLength);
  const shoulderSymmetryPct = round2(
    clamp((1 - shoulderLevelErrorDeg / 22) * 55 + armLengthSymmetry * 45, 45, 99.5)
  );

  // Upper-body plumb alignment (horizontal offset between mid-shoulder and mid-hip)
  const plumbDriftRatio = Math.abs(shoulderMid.x - hipMid.x) / torsoLength;
  const plumbDriftDeg =
    Math.round(((Math.atan(plumbDriftRatio) * 180) / Math.PI) * 10) / 10;
  const alignmentScore = round2(
    clamp(25 + 74.5 * Math.exp(-0.5 * (plumbDriftDeg / 5.5) ** 2), 25, 99.5)
  );

  // Side-view posture analysis (Forward Head Posture & Rounded Shoulders indicator)
  let forwardHeadDeg = 10.5;
  let postureSideConf = Math.max(45, baseConf - 22);
  let postureSideMethod =
    "Estimated from frontal nose-to-shoulder vertical spacing (capture Side-Facing Posture for true lateral forward-head analysis).";

  if (side && side.length >= 25) {
    // Pick whichever side (left or right) has higher ear+shoulder visibility
    const leftSideVis =
      (side[POSE.EAR_LEFT]?.visibility ?? 0) +
      (side[POSE.SHOULDER_LEFT]?.visibility ?? 0);
    const rightSideVis =
      (side[POSE.EAR_RIGHT]?.visibility ?? 0) +
      (side[POSE.SHOULDER_RIGHT]?.visibility ?? 0);

    const ear =
      leftSideVis >= rightSideVis ? side[POSE.EAR_LEFT] : side[POSE.EAR_RIGHT];
    const sh =
      leftSideVis >= rightSideVis
        ? side[POSE.SHOULDER_LEFT]
        : side[POSE.SHOULDER_RIGHT];
    const hip =
      leftSideVis >= rightSideVis ? side[POSE.HIP_LEFT] : side[POSE.HIP_RIGHT];

    const dx = Math.abs(ear.x - sh.x);
    const dy = Math.max(0.01, Math.abs(sh.y - ear.y));
    forwardHeadDeg = Math.round(((Math.atan2(dx, dy) * 180) / Math.PI) * 10) / 10;

    // Also evaluate shoulder-over-hip stack in lateral view
    const torsoDx = Math.abs(sh.x - hip.x);
    const torsoDy = Math.max(0.01, Math.abs(hip.y - sh.y));
    const torsoLeanDeg = (Math.atan2(torsoDx, torsoDy) * 180) / Math.PI;
    forwardHeadDeg = Math.round((forwardHeadDeg * 0.75 + torsoLeanDeg * 0.25) * 10) / 10;

    const sideQ = angleDetails.side?.bestFrameQuality.overallQuality ?? 75;
    postureSideConf = Math.round(clamp(sideQ * 0.9, 55, 92));
    postureSideMethod =
      "Lateral ear-to-acromion (shoulder) plumb-line angle and shoulder-to-hip stack measured from the Side-Facing Posture capture.";
  } else {
    // Subtle frontal head-center offset proxy
    const headDrop = Math.abs(f[POSE.NOSE].x - shoulderMid.x) / shoulderSpan;
    forwardHeadDeg = Math.round(clamp(8 + headDrop * 40, 6, 26) * 10) / 10;
  }

  const forwardHeadScore = round2(
    clamp(24 + 75.5 * Math.exp(-0.5 * (Math.max(0, forwardHeadDeg - 5) / 11.5) ** 2), 24, 99.5)
  );
  const shoulderLevelScore = round2(
    clamp(24 + 75.5 * Math.exp(-0.5 * (shoulderLevelErrorDeg / 4.2) ** 2), 24, 99.5)
  );
  const postureScore = round2(
    forwardHeadScore * 0.45 + shoulderLevelScore * 0.3 + alignmentScore * 0.25
  );

  // Silhouette / V-taper visual index & relative frame indicator (gender-calibrated)
  let vTaperScore = isFemale
    ? round2(
        rangeScore(shoulderToWaistVisual, 0.94, 1.22, 0.36) * 0.65 +
          rangeScore(shoulderToTorsoRatio, 0.64, 0.86, 0.28) * 0.35
      )
    : round2(
        rangeScore(shoulderToWaistVisual, 1.48, 1.78, 0.45) * 0.72 +
          rangeScore(shoulderToTorsoRatio, 0.76, 0.98, 0.32) * 0.28
      );

  // If female user supplied waist & hip tape measurements, blend true WHR into Hourglass Index
  const hasFemaleWHR =
    isFemale &&
    Boolean(profile.waistCircumferenceCm && profile.waistCircumferenceCm > 0) &&
    Boolean(profile.hipCircumferenceCm && profile.hipCircumferenceCm > 0);
  if (hasFemaleWHR) {
    const whrVal =
      (profile.waistCircumferenceCm as number) /
      (profile.hipCircumferenceCm as number);
    const whrScore = rangeScore(whrVal, 0.66, 0.73, 0.14);
    vTaperScore = round2(vTaperScore * 0.45 + whrScore * 0.55);
  }

  // Relative upper-body contour / frame indicator
  const frameIndex =
    Math.round(
      (shoulderToWaistVisual * 0.55 + shoulderToTorsoRatio * 0.45) * 100
    ) / 100;
  const frameScore = isFemale
    ? rangeScore(frameIndex, 0.84, 1.06, 0.28)
    : rangeScore(frameIndex, 1.15, 1.42, 0.35);

  // Height-Normalized Proportion Engine using manually entered user height (cm)
  // Standard anthropometric average: torso (acromion-to-trochanter) ≈ 30.0% of stature.
  // We use the user's manually entered heightCm strictly as a contextual reference scale
  // and clearly label all CV-derived cm equivalents as visual estimates.
  const heightCm = Math.max(120, Math.min(240, profile.heightCm || 175));
  const estimatedTorsoCm = Math.round(heightCm * 0.3 * 10) / 10;
  const estimatedShoulderWidthCm =
    Math.round(estimatedTorsoCm * shoulderToTorsoRatio * 10) / 10;
  const shoulderToHeightRatio =
    Math.round((estimatedShoulderWidthCm / heightCm) * 1000) / 1000;
  const torsoToHeightRatio = Math.round((estimatedTorsoCm / heightCm) * 1000) / 1000;

  const metrics: MetricDetail[] = [
    {
      id: "v_taper_visual",
      label: isFemale ? "Hourglass & Silhouette Index" : "V-Taper Visual Index",
      category: "physique",
      value: vTaperScore,
      displayValue: `${vTaperScore} / 100`,
      normalizedScore: vTaperScore,
      referenceRange: "75 – 95 / 100",
      gaugePosition: clamp(vTaperScore, 5, 98),
      confidence: toConfidence(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation: isFemale
        ? "Composite silhouette indicator combining balanced shoulder-to-hip proportion, torso harmony, and your waist-to-hip ratio when entered."
        : "Composite visual indicator of upper-torso taper combining biacromial shoulder span relative to hip/waist anchor and torso height.",
      methodology: isFemale
        ? "Weighted combination of visual shoulder-to-hip balance (#11↔#12 / #23↔#24), torso proportion, and tape WHR when provided."
        : "Weighted combination of visual shoulder-to-hip ratio (#11↔#12 / #23↔#24) and shoulder-to-torso ratio from Pose Landmarker.",
    },
    {
      id: "shoulder_to_waist_visual",
      label: isFemale
        ? "Shoulder-to-Hip Balance"
        : "Shoulder-to-Waist Visual Ratio",
      category: "physique",
      value: shoulderToWaistVisual,
      displayValue: `${shoulderToWaistVisual.toFixed(2)} : 1`,
      normalizedScore: isFemale
        ? rangeScore(shoulderToWaistVisual, 0.94, 1.22, 0.36)
        : rangeScore(shoulderToWaistVisual, 1.48, 1.78, 0.45),
      referenceRange: isFemale ? "0.94 – 1.22 : 1" : "1.48 – 1.78 : 1",
      gaugePosition: isFemale
        ? clamp(((shoulderToWaistVisual - 0.75) / 0.7) * 100, 5, 98)
        : clamp(((shoulderToWaistVisual - 1.05) / 0.95) * 100, 5, 98),
      confidence: toConfidence(baseConf - 4),
      confidenceScore: clamp(baseConf - 4, 42, 88),
      source: "cv_estimate",
      explanation: isFemale
        ? "Visual proportion between shoulder width and hip width. Balanced ratios near 1.0:1 indicate an even, classic hourglass frame."
        : "Visual width ratio between shoulder joints and pelvic/lower-waist landmarks. Clothing looseness and camera distance affect this visual estimate.",
      methodology:
        "Biacromial landmark span (#11↔#12) divided by hip landmark span (#23↔#24), averaged across front and back views when available. Not a tape-measure circumference.",
    },
    {
      id: "shoulder_width_estimate",
      label: "Visual Shoulder Width Estimate",
      category: "physique",
      value: estimatedShoulderWidthCm,
      displayValue: `~${estimatedShoulderWidthCm.toFixed(1)} cm`,
      unit: "cm (est.)",
      normalizedScore: rangeScore(shoulderToHeightRatio, 0.23, 0.28, 0.07),
      referenceRange: "23% – 28% of height",
      gaugePosition: clamp(((shoulderToHeightRatio - 0.18) / 0.14) * 100, 5, 98),
      confidence: toConfidence(baseConf - 10),
      confidenceScore: clamp(baseConf - 10, 40, 82),
      source: "cv_estimate",
      explanation:
        "Contextual biacromial width estimate scaled using your manually entered height. Treat as a visual proportion reference rather than a clinical measurement.",
      methodology:
        "Visual shoulder-to-torso landmark ratio scaled against standard anthropometric torso proportion of user-entered height.",
    },
    {
      id: "torso_proportions",
      label: "Torso Width-to-Length Ratio",
      category: "physique",
      value: shoulderToTorsoRatio,
      displayValue: shoulderToTorsoRatio.toFixed(2),
      normalizedScore: rangeScore(shoulderToTorsoRatio, 0.76, 0.98, 0.32),
      referenceRange: "0.76 – 0.98",
      gaugePosition: clamp(((shoulderToTorsoRatio - 0.52) / 0.65) * 100, 5, 98),
      confidence: toConfidence(baseConf),
      confidenceScore: baseConf,
      source: "calculated_ratio",
      explanation:
        "Evaluates upper-body frame breadth relative to vertical torso length (shoulder midpoint to hip midpoint).",
      methodology:
        "Shoulder span (#11↔#12) divided by mid-shoulder to mid-hip segment length.",
    },
    {
      id: "arm_to_torso",
      label: "Arm-to-Torso Proportion",
      category: "physique",
      value: armToTorsoRatio,
      displayValue: `${armToTorsoRatio.toFixed(2)}×`,
      normalizedScore: rangeScore(armToTorsoRatio, 1.02, 1.24, 0.35),
      referenceRange: "1.02× – 1.24×",
      gaugePosition: clamp(((armToTorsoRatio - 0.75) / 0.75) * 100, 5, 98),
      confidence: toConfidence(baseConf - 5),
      confidenceScore: clamp(baseConf - 5, 42, 88),
      source: "calculated_ratio",
      explanation:
        "Compares total visible arm length (shoulder → elbow → wrist) against vertical torso length.",
      methodology:
        "Mean left/right articulated limb length (#11→#13→#15 and #12→#14→#16) divided by torso height.",
    },
    {
      id: "upper_body_frame_indicator",
      label: "Upper-Body Frame & Contour Index",
      category: "physique",
      value: frameIndex,
      displayValue: `${frameIndex.toFixed(2)} idx`,
      normalizedScore: frameScore,
      referenceRange: "1.15 – 1.42 idx",
      gaugePosition: clamp(((frameIndex - 0.8) / 0.85) * 100, 5, 98),
      confidence: toConfidence(baseConf - 8),
      confidenceScore: clamp(baseConf - 8, 40, 84),
      source: "cv_estimate",
      explanation:
        "Visual indicator of upper-frame breadth and athletic silhouette balance derived purely from skeletal proportions. Does NOT measure muscle mass or body-fat percentage.",
      methodology:
        "Composite of visual shoulder-to-waist ratio (55%) and shoulder-to-torso breadth ratio (45%).",
    },
    {
      id: "shoulder_symmetry",
      label: "Left-Right Shoulder Symmetry",
      category: "physique",
      value: shoulderSymmetryPct,
      displayValue: `${shoulderSymmetryPct}%`,
      unit: "%",
      normalizedScore: shoulderSymmetryPct,
      referenceRange: "90% – 100%",
      gaugePosition: clamp(((shoulderSymmetryPct - 65) / 35) * 100, 5, 98),
      confidence: toConfidence(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation:
        "Measures bilateral shoulder height balance and left/right arm segment visual symmetry.",
      methodology:
        "Combines shoulder-line horizontal deviation angle (#11↔#12) with left-vs-right arm length parity.",
    },
  ];

  const postureMetrics: MetricDetail[] = [
    {
      id: "forward_head_posture",
      label: "Cervical & Lateral Head Alignment",
      category: "posture",
      value: forwardHeadDeg,
      displayValue: `${forwardHeadDeg.toFixed(1)}° offset`,
      unit: "deg",
      normalizedScore: forwardHeadScore,
      referenceRange: "0° – 12° offset",
      gaugePosition: clamp(100 - (forwardHeadDeg / 32) * 100, 5, 98),
      confidence: toConfidence(postureSideConf),
      confidenceScore: postureSideConf,
      source: "cv_estimate",
      explanation:
        "Evaluates forward-head shift and lateral torso stacking. Smaller ear-to-shoulder horizontal offset reflects tall, neutral cervical alignment.",
      methodology: postureSideMethod,
    },
    {
      id: "shoulder_level",
      label: "Shoulder Levelness",
      category: "posture",
      value: shoulderLevelErrorDeg,
      displayValue: `${shoulderLevelErrorDeg.toFixed(1)}° tilt`,
      unit: "deg",
      normalizedScore: shoulderLevelScore,
      referenceRange: "0° – 2.5° tilt",
      gaugePosition: clamp(100 - (shoulderLevelErrorDeg / 10) * 100, 5, 98),
      confidence: toConfidence(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation:
        "Detects uneven shoulder elevation or habitual lateral slump in relaxed standing posture.",
      methodology:
        "Absolute horizontal tilt angle across left and right acromial landmarks (#11 ↔ #12).",
    },
    {
      id: "upper_body_alignment",
      label: "Torso Plumb Alignment",
      category: "posture",
      value: plumbDriftDeg,
      displayValue: `${plumbDriftDeg.toFixed(1)}° drift`,
      unit: "deg",
      normalizedScore: alignmentScore,
      referenceRange: "0° – 3.0° drift",
      gaugePosition: clamp(100 - (plumbDriftDeg / 12) * 100, 5, 98),
      confidence: toConfidence(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation:
        "Checks whether your upper ribcage and shoulders stack cleanly above your pelvis without lateral lean.",
      methodology:
        "Angle of mid-shoulder to mid-hip centerline relative to vertical plumb axis.",
    },
  ];

  // Height-Normalized Proportion Engine (clearly distinguishing user-entered vs CV vs calculated)
  const heightNormalizedMetrics: MetricDetail[] = [
    {
      id: "manual_height_ref",
      label: "Reference Height (User Entered)",
      category: "physique",
      value: heightCm,
      displayValue: `${heightCm} cm`,
      unit: "cm",
      normalizedScore: 100,
      referenceRange: "Manual baseline",
      gaugePosition: 50,
      confidence: "high",
      confidenceScore: 100,
      source: "user_entered",
      explanation:
        "Your manually entered height serves as the anchor for normalized body ratios. ChadCheck never guesses height from camera footage.",
      methodology: "Direct user input from My Profile.",
    },
    {
      id: "shoulder_to_height_ratio",
      label: "Est. Shoulder-Width-to-Height",
      category: "physique",
      value: shoulderToHeightRatio,
      displayValue: `${(shoulderToHeightRatio * 100).toFixed(1)}%`,
      normalizedScore: rangeScore(shoulderToHeightRatio, 0.23, 0.28, 0.07),
      referenceRange: "23% – 28% of height",
      gaugePosition: clamp(((shoulderToHeightRatio - 0.18) / 0.14) * 100, 5, 98),
      confidence: toConfidence(baseConf - 10),
      confidenceScore: clamp(baseConf - 10, 40, 82),
      source: "calculated_ratio",
      explanation:
        "Estimated visual shoulder span normalized by your entered height.",
      methodology:
        "Estimated visual shoulder width ÷ user-entered height (cm).",
    },
    {
      id: "torso_to_height_context",
      label: "Torso-to-Height Context",
      category: "physique",
      value: torsoToHeightRatio,
      displayValue: `~${(torsoToHeightRatio * 100).toFixed(1)}% (${estimatedTorsoCm} cm)`,
      normalizedScore: 85,
      referenceRange: "~28% – 32% of height",
      gaugePosition: 60,
      confidence: "moderate",
      confidenceScore: 68,
      source: "calculated_ratio",
      explanation:
        "Reference upper-torso vertical scale paired with your manually entered height for longitudinal visual tracking.",
      methodology:
        "Anthropometric reference torso proportion anchored to manually entered stature.",
    },
  ];

  // Add exact user-entered tape measurement ratios whenever supplied!
  if (profile.waistCircumferenceCm && profile.waistCircumferenceCm > 0) {
    const wth = Math.round((profile.waistCircumferenceCm / heightCm) * 1000) / 1000;
    heightNormalizedMetrics.push({
      id: "manual_waist_to_height",
      label: "Waist-to-Height Ratio (Tape)",
      category: "physique",
      value: wth,
      displayValue: wth.toFixed(3),
      normalizedScore: isFemale
        ? rangeScore(wth, 0.39, 0.46, 0.12)
        : rangeScore(wth, 0.42, 0.49, 0.12),
      referenceRange: isFemale ? "0.39 – 0.46" : "0.42 – 0.49",
      gaugePosition: clamp(((0.6 - wth) / 0.25) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Calculated directly from your manually entered waist circumference and height — a reliable health and aesthetic taper indicator.",
      methodology: "User-entered waist circumference (cm) ÷ user-entered height (cm).",
    });
  }

  // Female-specific tape ratios: Waist-to-Hip (WHR), Bust-to-Waist, Bust-to-Hip, Cup Size
  if (
    isFemale &&
    profile.waistCircumferenceCm &&
    profile.hipCircumferenceCm &&
    profile.hipCircumferenceCm > 0
  ) {
    const whr =
      Math.round(
        (profile.waistCircumferenceCm / profile.hipCircumferenceCm) * 100
      ) / 100;
    heightNormalizedMetrics.push({
      id: "manual_waist_to_hip",
      label: "Waist-to-Hip Ratio (WHR)",
      category: "physique",
      value: whr,
      displayValue: whr.toFixed(2),
      normalizedScore: rangeScore(whr, 0.66, 0.73, 0.14),
      referenceRange: "0.66 – 0.73",
      gaugePosition: clamp(((0.92 - whr) / 0.34) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Classic hourglass proportion comparing waist circumference to hip circumference.",
      methodology:
        "User-entered waist circumference (cm) ÷ user-entered hip circumference (cm).",
    });
  }

  if (
    isFemale &&
    profile.bustCircumferenceCm &&
    profile.waistCircumferenceCm &&
    profile.waistCircumferenceCm > 0
  ) {
    const bwr =
      Math.round(
        (profile.bustCircumferenceCm / profile.waistCircumferenceCm) * 100
      ) / 100;
    heightNormalizedMetrics.push({
      id: "manual_bust_to_waist",
      label: "Bust-to-Waist Ratio (Tape)",
      category: "physique",
      value: bwr,
      displayValue: `${bwr.toFixed(2)} : 1`,
      normalizedScore: rangeScore(bwr, 1.3, 1.48, 0.28),
      referenceRange: "1.30 – 1.48 : 1",
      gaugePosition: clamp(((bwr - 1.05) / 0.6) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Upper-to-midsection silhouette taper calculated from your entered bust and waist measurements.",
      methodology:
        "User-entered bust circumference (cm) ÷ user-entered waist circumference (cm).",
    });
  }

  if (
    isFemale &&
    profile.bustCircumferenceCm &&
    profile.hipCircumferenceCm &&
    profile.hipCircumferenceCm > 0
  ) {
    const bhr =
      Math.round(
        (profile.bustCircumferenceCm / profile.hipCircumferenceCm) * 100
      ) / 100;
    heightNormalizedMetrics.push({
      id: "manual_bust_to_hip",
      label: "Bust-to-Hip Balance (Tape)",
      category: "physique",
      value: bhr,
      displayValue: `${bhr.toFixed(2)} : 1`,
      normalizedScore: rangeScore(bhr, 0.92, 1.06, 0.22),
      referenceRange: "0.92 – 1.06 : 1",
      gaugePosition: clamp(((bhr - 0.7) / 0.6) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Upper-to-lower silhouette symmetry comparing bust and hip circumferences (values near 1.0:1 indicate balanced hourglass symmetry).",
      methodology:
        "User-entered bust circumference (cm) ÷ user-entered hip circumference (cm).",
    });
  }

  if (isFemale && (profile.cupSize || (profile.bustCircumferenceCm && profile.underbustCircumferenceCm))) {
    const diffCm =
      profile.bustCircumferenceCm && profile.underbustCircumferenceCm
        ? Math.max(0, profile.bustCircumferenceCm - profile.underbustCircumferenceCm)
        : null;
    const derivedCup =
      profile.cupSize ||
      (diffCm !== null
        ? diffCm < 11
          ? "AA"
          : diffCm < 13.5
          ? "A"
          : diffCm < 16
          ? "B"
          : diffCm < 18.5
          ? "C"
          : diffCm < 21
          ? "D"
          : diffCm < 23.5
          ? "DD"
          : diffCm < 26
          ? "E"
          : "F+"
        : undefined);
    if (derivedCup) {
      heightNormalizedMetrics.push({
        id: "manual_cup_profile",
        label: "Bust / Cup Profile",
        category: "physique",
        value: diffCm ?? 16,
        displayValue: profile.bustCircumferenceCm
          ? `${derivedCup} Cup (${profile.bustCircumferenceCm} cm)`
          : `${derivedCup} Cup`,
        normalizedScore: 88,
        referenceRange: "Profile stat",
        gaugePosition: 70,
        confidence: "high",
        confidenceScore: 98,
        source: "user_entered",
        explanation:
          "Your entered cup profile (or computed from bust minus underbust circumference) recorded for body-proportion tracking.",
        methodology: "User-entered cup size / bust-to-underbust difference.",
      });
    }
  }

  if (
    profile.shoulderCircumferenceCm &&
    profile.waistCircumferenceCm &&
    profile.waistCircumferenceCm > 0
  ) {
    const tapeSWR =
      Math.round((profile.shoulderCircumferenceCm / profile.waistCircumferenceCm) * 100) /
      100;
    heightNormalizedMetrics.push({
      id: "manual_shoulder_to_waist",
      label: "Shoulder-to-Waist Ratio (Tape)",
      category: "physique",
      value: tapeSWR,
      displayValue: `${tapeSWR.toFixed(2)} : 1`,
      normalizedScore: rangeScore(tapeSWR, 1.48, 1.68, 0.35),
      referenceRange: "1.48 – 1.68 : 1",
      gaugePosition: clamp(((tapeSWR - 1.1) / 0.8) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Exact circumference ratio calculated from your manually entered shoulder and waist tape measurements.",
      methodology:
        "User-entered shoulder circumference (cm) ÷ user-entered waist circumference (cm).",
    });
  }

  if (profile.armSpanCm && profile.armSpanCm > 0) {
    const apeIndex = Math.round((profile.armSpanCm / heightCm) * 1000) / 1000;
    const diffCm = Math.round((profile.armSpanCm - heightCm) * 10) / 10;
    heightNormalizedMetrics.push({
      id: "manual_arm_span_ratio",
      label: "Arm-Span-to-Height (Ape Index)",
      category: "physique",
      value: apeIndex,
      displayValue: `${apeIndex.toFixed(3)} (${diffCm >= 0 ? "+" : ""}${diffCm} cm)`,
      normalizedScore: rangeScore(apeIndex, 0.99, 1.05, 0.1),
      referenceRange: "0.99 – 1.05",
      gaugePosition: clamp(((apeIndex - 0.92) / 0.18) * 100, 5, 98),
      confidence: "high",
      confidenceScore: 98,
      source: "calculated_ratio",
      explanation:
        "Compares your manually entered fingertip-to-fingertip arm span with your height.",
      methodology: "User-entered arm span (cm) ÷ user-entered height (cm).",
    });
  }

  const physiquePresentation = round2(
    vTaperScore * 0.42 +
      frameScore * 0.25 +
      shoulderSymmetryPct * 0.18 +
      postureScore * 0.15
  );

  return {
    metrics,
    postureMetrics,
    heightNormalizedMetrics,
    scores: {
      physiquePresentation,
      vTaper: vTaperScore,
      posture: postureScore,
      upperBodySymmetry: shoulderSymmetryPct,
    },
  };
}
