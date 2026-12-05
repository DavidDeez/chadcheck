import {
  CapturedFacialAngle,
  ConfidenceLevel,
  FacialCaptureAngle,
  MetricDetail,
  NormalizedLandmark,
  UserGender,
} from "@/types";

/**
 * Canonical MediaPipe 468/478 Face Mesh landmark indices used for
 * deterministic anthropometric geometry extraction.
 */
const LM = {
  FOREHEAD_TOP: 10, // Approximate trichion / upper forehead border
  GLABELLA: 9, // Midpoint between eyebrows
  NASION: 168, // Nasal bridge root
  PRONASALE: 1, // Nasal tip
  SUBNASALE: 2, // Base of nasal septum
  UPPER_LIP_TOP: 0, // Labiale superius (top of upper lip)
  LOWER_LIP_BOTTOM: 17, // Labiale inferius
  MENTON: 152, // Lowest point of chin
  ZYGION_LEFT: 454, // Left lateral cheekbone contour (viewer right)
  ZYGION_RIGHT: 234, // Right lateral cheekbone contour (viewer left)
  GONION_LEFT: 397, // Left mandibular angle / jaw corner
  GONION_RIGHT: 172, // Right mandibular angle / jaw corner
  EYE_RIGHT_OUTER: 33,
  EYE_RIGHT_INNER: 133,
  EYE_LEFT_INNER: 362,
  EYE_LEFT_OUTER: 263,
  NOSE_RIGHT_ALA: 129,
  NOSE_LEFT_ALA: 358,
  MOUTH_RIGHT: 61,
  MOUTH_LEFT: 291,
  BROW_RIGHT_MID: 105,
  BROW_LEFT_MID: 334,
  CHEEK_RIGHT: 205,
  CHEEK_LEFT: 425,
};

/** Symmetric bilateral landmark pairs for midline mirror symmetry computation */
const SYMMETRY_PAIRS: [number, number][] = [
  [33, 263], // Outer eye corners
  [133, 362], // Inner eye corners
  [105, 334], // Mid eyebrows
  [234, 454], // Bizygomatic contours
  [172, 397], // Jaw corners (gonions)
  [129, 358], // Nasal alae
  [61, 291], // Mouth commissures
  [205, 425], // Mid-cheeks
  [159, 386], // Upper eyelids
  [145, 374], // Lower eyelids
];

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function toConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 78) return "high";
  if (score >= 55) return "moderate";
  return "low";
}

/**
 * Continuous plateau-Gaussian harmony kernel (0.00 - 100.00, 2 decimal precision).
 * Yields smooth, mathematically consistent scores around [idealMin, idealMax]
 * with standard deviation scale `falloff`. Strictly subjective & entertainment-oriented.
 */
function rangeHarmonyScore(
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
  const raw = 18 + 72 * Math.exp(-0.5 * (dist / sigma) * (dist / sigma));
  return round2(clamp(raw, 18, 90));
}

/**
 * Rotates landmarks in 2D to remove head roll using the inter-ocular line,
 * ensuring frontal ratios are invariant to small camera tilts.
 */
function deRollLandmarks(landmarks: NormalizedLandmark[]): NormalizedLandmark[] {
  const rightEye = landmarks[LM.EYE_RIGHT_OUTER];
  const leftEye = landmarks[LM.EYE_LEFT_OUTER];
  if (!rightEye || !leftEye) return landmarks;

  const cx = (rightEye.x + leftEye.x) / 2;
  const cy = (rightEye.y + leftEye.y) / 2;
  const angle = -Math.atan2(leftEye.y - rightEye.y, leftEye.x - rightEye.x);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return landmarks.map((lm) => {
    const dx = lm.x - cx;
    const dy = lm.y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
      z: lm.z,
      visibility: lm.visibility,
    };
  });
}

export interface ComputedFacialAnalysis {
  metrics: MetricDetail[];
  scores: {
    facialAesthetics: number;
    facialHarmony: number;
    facialSymmetry: number;
    groomingPresentation: number;
  };
}

/**
 * Deterministic 13-metric facial measurement engine.
 * Computes anthropometric ratios directly from MediaPipe Face Landmarker points.
 */
export function computeFacialAnalysis(
  angleDetails: Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>,
  gender: UserGender = "male"
): ComputedFacialAnalysis {
  const isFemale = gender === "female";
  const frontCapture =
    angleDetails.front ?? Object.values(angleDetails).find(Boolean);

  if (!frontCapture || frontCapture.landmarks.length < 468) {
    throw new Error(
      "Insufficient facial landmarks captured. A front-facing capture with 468+ landmarks is required."
    );
  }

  const rawFront = frontCapture.landmarks;
  const lms = deRollLandmarks(rawFront);

  // Base confidence derived from front frame quality and head pose neutrality
  const posePenalty =
    Math.abs(frontCapture.headPose.yaw) * 1.4 +
    Math.abs(frontCapture.headPose.pitch) * 1.2 +
    Math.abs(frontCapture.headPose.roll) * 0.8;
  const baseConf = Math.round(
    clamp(frontCapture.bestFrameQuality.overallQuality - posePenalty * 0.6, 38, 96)
  );

  // Core reference lengths
  const bizygomaticWidth = Math.max(
    0.001,
    dist2D(lms[LM.ZYGION_RIGHT], lms[LM.ZYGION_LEFT])
  );
  const bigonialWidth = dist2D(lms[LM.GONION_RIGHT], lms[LM.GONION_LEFT]);
  const facialHeight = Math.max(
    0.001,
    dist2D(lms[LM.FOREHEAD_TOP], lms[LM.MENTON])
  );

  // 1. Facial Symmetry Estimate
  // Midline X averaged across glabella, nasion, subnasale, and menton
  const midlineX =
    (lms[LM.GLABELLA].x +
      lms[LM.NASION].x +
      lms[LM.SUBNASALE].x +
      lms[LM.MENTON].x) /
    4;
  let symErrorSum = 0;
  for (const [rIdx, lIdx] of SYMMETRY_PAIRS) {
    const r = lms[rIdx];
    const l = lms[lIdx];
    // Horizontal mirror error + vertical level error, normalized by bizygomatic width
    const rDistX = Math.abs(midlineX - r.x);
    const lDistX = Math.abs(l.x - midlineX);
    const dxErr = Math.abs(rDistX - lDistX) / bizygomaticWidth;
    const dyErr = Math.abs(r.y - l.y) / bizygomaticWidth;
    symErrorSum += Math.hypot(dxErr, dyErr);
  }
  const meanSymError = symErrorSum / SYMMETRY_PAIRS.length;
  // Convert normalized bilateral deviation into a 0.00-100.00 continuous symmetry index
  const symmetryPct = round2(clamp((1 - meanSymError * 2.4) * 100, 50, 99.6));
  const symmetryScore = round2(clamp((symmetryPct - 56) * 2.27, 25, 99.2));

  // 2. Facial Thirds (Upper: #10->#9, Middle: #9->#2, Lower: #2->#152)
  const upperThird = Math.max(0.001, Math.abs(lms[LM.GLABELLA].y - lms[LM.FOREHEAD_TOP].y));
  const middleThird = Math.max(0.001, Math.abs(lms[LM.SUBNASALE].y - lms[LM.GLABELLA].y));
  const lowerThird = Math.max(0.001, Math.abs(lms[LM.MENTON].y - lms[LM.SUBNASALE].y));
  const thirdsTotal = upperThird + middleThird + lowerThird;
  const upperPct = Math.round((upperThird / thirdsTotal) * 1000) / 10;
  const middlePct = Math.round((middleThird / thirdsTotal) * 1000) / 10;
  const lowerPct = Math.round((lowerThird / thirdsTotal) * 1000) / 10;
  const thirdsDeviation =
    (Math.abs(upperPct - 33.33) +
      Math.abs(middlePct - 33.33) +
      Math.abs(lowerPct - 33.33)) /
    3;
  const thirdsScore = round2(
    clamp(24 + 75.5 * Math.exp(-0.5 * (thirdsDeviation / 5.4) ** 2), 24, 99.5)
  );

  // 3. Facial Width-to-Height Ratio (fWHR)
  // Bizygomatic width / upper facial height (glabella/brow midpoint to upper lip border)
  const upperFaceHeight = Math.max(
    0.001,
    Math.abs(lms[LM.UPPER_LIP_TOP].y - lms[LM.GLABELLA].y)
  );
  const fwhr = Math.round((bizygomaticWidth / upperFaceHeight) * 100) / 100;
  const fwhrScore = isFemale
    ? rangeHarmonyScore(fwhr, 1.74, 1.98, 0.45)
    : rangeHarmonyScore(fwhr, 1.82, 2.08, 0.45);

  // 4. Interocular Distance (inner canthi relative to bizygomatic width)
  const intercanthalDist = dist2D(lms[LM.EYE_RIGHT_INNER], lms[LM.EYE_LEFT_INNER]);
  const interocularRatio =
    Math.round((intercanthalDist / bizygomaticWidth) * 1000) / 10; // % of bizygomatic width
  const interocularScore = rangeHarmonyScore(interocularRatio, 23, 29, 9);

  // 5. Eye Spacing Ratio (intercanthal width / mean palpebral fissure width)
  const rightEyeWidth = dist2D(lms[LM.EYE_RIGHT_OUTER], lms[LM.EYE_RIGHT_INNER]);
  const leftEyeWidth = dist2D(lms[LM.EYE_LEFT_INNER], lms[LM.EYE_LEFT_OUTER]);
  const meanEyeWidth = Math.max(0.001, (rightEyeWidth + leftEyeWidth) / 2);
  const eyeSpacingRatio = Math.round((intercanthalDist / meanEyeWidth) * 100) / 100;
  const eyeSpacingScore = rangeHarmonyScore(eyeSpacingRatio, 0.92, 1.14, 0.38);

  // 6. Nose-to-Face Proportions (nasal alar width / bizygomatic width)
  const nasalWidth = dist2D(lms[LM.NOSE_RIGHT_ALA], lms[LM.NOSE_LEFT_ALA]);
  const nasalLength = dist2D(lms[LM.NASION], lms[LM.SUBNASALE]);
  const noseWidthRatioPct =
    Math.round((nasalWidth / bizygomaticWidth) * 1000) / 10;
  const noseLengthRatioPct =
    Math.round((nasalLength / facialHeight) * 1000) / 10;
  const noseScore = round2(
    (rangeHarmonyScore(noseWidthRatioPct, 21, 27.5, 9) +
      rangeHarmonyScore(noseLengthRatioPct, 27, 34, 10)) /
      2
  );

  // 7. Jaw Width (bigonial width relative to facial height)
  const jawToHeightRatio =
    Math.round((bigonialWidth / facialHeight) * 100) / 100;
  const jawWidthScore = isFemale
    ? rangeHarmonyScore(jawToHeightRatio, 0.55, 0.71, 0.24)
    : rangeHarmonyScore(jawToHeightRatio, 0.62, 0.78, 0.24);

  // 8. Jaw-to-Cheek Width Ratio (bigonial / bizygomatic)
  const jawToCheekRatio =
    Math.round((bigonialWidth / bizygomaticWidth) * 100) / 100;
  const jawToCheekScore = isFemale
    ? rangeHarmonyScore(jawToCheekRatio, 0.69, 0.82, 0.22)
    : rangeHarmonyScore(jawToCheekRatio, 0.77, 0.91, 0.22);

  // 9. Chin Proportions (lower lip border to menton / lower third height)
  const chinHeight = Math.max(
    0.001,
    Math.abs(lms[LM.MENTON].y - lms[LM.LOWER_LIP_BOTTOM].y)
  );
  const chinToLowerThirdPct =
    Math.round((chinHeight / lowerThird) * 1000) / 10;
  const chinScore = rangeHarmonyScore(chinToLowerThirdPct, 48, 60, 18);

  // 10. Facial Length / Morphological Facial Index (height / bizygomatic width)
  const facialLengthRatio =
    Math.round((facialHeight / bizygomaticWidth) * 100) / 100;
  const facialLengthScore = rangeHarmonyScore(facialLengthRatio, 1.24, 1.42, 0.3);

  // 11. Lower-Face Proportions (chin-to-philtrum ratio)
  const philtrumLength = Math.max(
    0.001,
    Math.abs(lms[LM.UPPER_LIP_TOP].y - lms[LM.SUBNASALE].y)
  );
  const chinToPhiltrumRatio =
    Math.round((chinHeight / philtrumLength) * 100) / 100;
  const lowerFaceScore = isFemale
    ? rangeHarmonyScore(chinToPhiltrumRatio, 1.75, 2.4, 1.05)
    : rangeHarmonyScore(chinToPhiltrumRatio, 1.9, 2.7, 1.1);

  // 12. Profile Geometry (uses side profile capture if present, else 3D z-depth proxy)
  const profileCapture =
    angleDetails.left_profile ??
    angleDetails.right_profile ??
    angleDetails.left_three_quarter ??
    angleDetails.right_three_quarter;

  let profileConvexityDeg = 166;
  let profileConfidence = Math.max(45, baseConf - 22);
  let profileMethod =
    "3D MediaPipe z-coordinate approximation across glabella (#9), subnasale (#2), and menton (#152) from frontal view (capture a profile angle for higher precision).";

  if (profileCapture && profileCapture.landmarks.length >= 468) {
    const pl = profileCapture.landmarks;
    // In profile view, horizontal X represents anterior-posterior depth and Y represents vertical axis
    const v1x = pl[LM.GLABELLA].x - pl[LM.SUBNASALE].x;
    const v1y = pl[LM.GLABELLA].y - pl[LM.SUBNASALE].y;
    const v2x = pl[LM.MENTON].x - pl[LM.SUBNASALE].x;
    const v2y = pl[LM.MENTON].y - pl[LM.SUBNASALE].y;
    const dot = v1x * v2x + v1y * v2y;
    const mag = Math.max(0.0001, Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y));
    const angleDeg = (Math.acos(clamp(dot / mag, -1, 1)) * 180) / Math.PI;
    profileConvexityDeg = Math.round(angleDeg * 10) / 10;
    profileConfidence = Math.round(
      clamp(profileCapture.bestFrameQuality.overallQuality * 0.92, 55, 92)
    );
    profileMethod =
      "Measured soft-tissue facial convexity angle (glabella #9 → subnasale #2 → pogonion/menton #152) from captured lateral/three-quarter profile frame.";
  } else {
    // 3D z-depth approximation from frontal landmarks
    const v1z = lms[LM.GLABELLA].z - lms[LM.SUBNASALE].z;
    const v1y = lms[LM.GLABELLA].y - lms[LM.SUBNASALE].y;
    const v2z = lms[LM.MENTON].z - lms[LM.SUBNASALE].z;
    const v2y = lms[LM.MENTON].y - lms[LM.SUBNASALE].y;
    const dot = v1z * v2z + v1y * v2y;
    const mag = Math.max(0.0001, Math.hypot(v1z, v1y) * Math.hypot(v2z, v2y));
    profileConvexityDeg = Math.round(
      ((Math.acos(clamp(dot / mag, -1, 1)) * 180) / Math.PI) * 10
    ) / 10;
  }
  const profileScore = rangeHarmonyScore(profileConvexityDeg, 160, 174, 18);

  // 13. Facial Alignment (canthal tilt + ocular/mouth horizontal parallelism)
  const rightEyeAngle =
    (Math.atan2(
      lms[LM.EYE_RIGHT_INNER].y - lms[LM.EYE_RIGHT_OUTER].y,
      lms[LM.EYE_RIGHT_INNER].x - lms[LM.EYE_RIGHT_OUTER].x
    ) *
      180) /
    Math.PI;
  const leftEyeAngle =
    (Math.atan2(
      lms[LM.EYE_LEFT_INNER].y - lms[LM.EYE_LEFT_OUTER].y,
      lms[LM.EYE_LEFT_OUTER].x - lms[LM.EYE_LEFT_INNER].x
    ) *
      180) /
    Math.PI;
  const meanCanthalTilt = Math.round(((rightEyeAngle + leftEyeAngle) / 2) * 10) / 10;

  const mouthSlopeDeg = Math.abs(
    (Math.atan2(
      lms[LM.MOUTH_LEFT].y - lms[LM.MOUTH_RIGHT].y,
      lms[LM.MOUTH_LEFT].x - lms[LM.MOUTH_RIGHT].x
    ) *
      180) /
      Math.PI
  );
  const alignmentScore = round2(
    clamp(
      rangeHarmonyScore(meanCanthalTilt, 1.5, 7.5, 8) * 0.55 +
        clamp(100 - mouthSlopeDeg * 9, 40, 100) * 0.45,
      35,
      99.2
    )
  );

  const metrics: MetricDetail[] = [
    {
      id: "facial_symmetry",
      label: "Facial Symmetry Estimate",
      category: "facial",
      value: symmetryPct,
      displayValue: `${symmetryPct.toFixed(1)}%`,
      unit: "%",
      normalizedScore: symmetryScore,
      referenceRange: "90% – 98%",
      gaugePosition: clamp(((symmetryPct - 70) / 30) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation:
        "Estimates bilateral balance across 10 paired ocular, zygomatic, nasal, jaw, and mouth landmarks mirrored over the facial midline.",
      methodology:
        "Roll-normalized 2D Euclidean mirror discrepancy across 10 canonical MediaPipe landmark pairs divided by bizygomatic width.",
    },
    {
      id: "facial_thirds",
      label: "Facial Thirds Balance",
      category: "facial",
      value: Math.round((100 - thirdsDeviation * 3) * 10) / 10,
      displayValue: `${upperPct.toFixed(0)} / ${middlePct.toFixed(0)} / ${lowerPct.toFixed(0)}%`,
      normalizedScore: thirdsScore,
      referenceRange: "~33 / 33 / 33%",
      gaugePosition: clamp(thirdsScore, 5, 98),
      confidence: toConfidenceLevel(baseConf - 6),
      confidenceScore: clamp(baseConf - 6, 40, 92),
      source: "calculated_ratio",
      explanation:
        "Compares vertical vertical distribution across upper (forehead), middle (brow-to-nose base), and lower (nose base-to-chin) facial zones.",
      methodology:
        "Vertical span ratios between MediaPipe #10 (upper forehead), #9 (glabella), #2 (subnasale), and #152 (menton). Hairline occlusion can affect the upper third.",
      subValues: [
        { label: "Upper", value: `${upperPct.toFixed(1)}%` },
        { label: "Middle", value: `${middlePct.toFixed(1)}%` },
        { label: "Lower", value: `${lowerPct.toFixed(1)}%` },
      ],
    },
    {
      id: "fwhr",
      label: "Facial Width-to-Height Ratio (fWHR)",
      category: "facial",
      value: fwhr,
      displayValue: fwhr.toFixed(2),
      normalizedScore: fwhrScore,
      referenceRange: "1.80 – 2.08",
      gaugePosition: clamp(((fwhr - 1.45) / 0.95) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf),
      confidenceScore: baseConf,
      source: "calculated_ratio",
      explanation:
        "Ratio of cheekbone width (bizygomatic span) to upper facial height (brow center to top of upper lip).",
      methodology:
        "Euclidean distance (#234 ↔ #454) divided by vertical distance (#9 ↔ #0) after roll alignment.",
    },
    {
      id: "interocular_distance",
      label: "Interocular Distance Ratio",
      category: "facial",
      value: interocularRatio,
      displayValue: `${interocularRatio.toFixed(1)}%`,
      unit: "% of width",
      normalizedScore: interocularScore,
      referenceRange: "23% – 29%",
      gaugePosition: clamp(((interocularRatio - 16) / 20) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf + 2),
      confidenceScore: clamp(baseConf + 2, 45, 97),
      source: "calculated_ratio",
      explanation:
        "Distance between inner eye corners expressed as a percentage of total cheekbone width.",
      methodology:
        "Inner canthal distance (#133 ↔ #362) normalized by bizygomatic width (#234 ↔ #454).",
    },
    {
      id: "eye_spacing",
      label: "Eye Spacing (One-Eye Rule)",
      category: "facial",
      value: eyeSpacingRatio,
      displayValue: `${eyeSpacingRatio.toFixed(2)}×`,
      normalizedScore: eyeSpacingScore,
      referenceRange: "0.92× – 1.14×",
      gaugePosition: clamp(((eyeSpacingRatio - 0.65) / 0.8) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf + 2),
      confidenceScore: clamp(baseConf + 2, 45, 97),
      source: "calculated_ratio",
      explanation:
        "Compares the gap between your eyes to the average horizontal width of one eye (classical neoclassical 'one-eye' spacing benchmark ≈ 1.0×).",
      methodology:
        "Intercanthal span (#133 ↔ #362) divided by mean palpebral fissure width ((#33↔#133 + #362↔#263)/2).",
    },
    {
      id: "nose_proportions",
      label: "Nose-to-Face Proportions",
      category: "facial",
      value: noseWidthRatioPct,
      displayValue: `${noseWidthRatioPct.toFixed(1)}% W · ${noseLengthRatioPct.toFixed(1)}% L`,
      normalizedScore: noseScore,
      referenceRange: "21–27.5% W · 27–34% L",
      gaugePosition: clamp(((noseWidthRatioPct - 15) / 20) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf),
      confidenceScore: baseConf,
      source: "calculated_ratio",
      explanation:
        "Evaluates nasal alar width relative to cheekbone width and nasal bridge length relative to total facial length.",
      methodology:
        "Alar width (#129 ↔ #358) / bizygomatic width, plus bridge length (#168 ↔ #2) / facial height (#10 ↔ #152).",
    },
    {
      id: "jaw_width",
      label: "Jaw Width Index",
      category: "facial",
      value: jawToHeightRatio,
      displayValue: jawToHeightRatio.toFixed(2),
      normalizedScore: jawWidthScore,
      referenceRange: isFemale ? "0.55 – 0.71" : "0.62 – 0.78",
      gaugePosition: clamp(((jawToHeightRatio - 0.45) / 0.5) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf - 4),
      confidenceScore: clamp(baseConf - 4, 42, 92),
      source: "cv_estimate",
      explanation:
        "Estimates lower mandibular width (gonion to gonion) relative to overall facial height.",
      methodology:
        "Bigonial landmark span (#172 ↔ #397) divided by morphological facial height (#10 ↔ #152).",
    },
    {
      id: "jaw_to_cheek",
      label: "Jaw-to-Cheek Width Ratio",
      category: "facial",
      value: jawToCheekRatio,
      displayValue: `${Math.round(jawToCheekRatio * 100)}%`,
      normalizedScore: jawToCheekScore,
      referenceRange: isFemale ? "69% – 82%" : "77% – 91%",
      gaugePosition: clamp(((jawToCheekRatio - 0.6) / 0.45) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf - 3),
      confidenceScore: clamp(baseConf - 3, 44, 93),
      source: "calculated_ratio",
      explanation: isFemale
        ? "Measures graceful cheekbone-to-jaw taper. Values near 70–82% reflect a soft, balanced V-line contour."
        : "Measures structural taper from cheekbones to jaw corners. Values near 80–90% indicate balanced angularity without excessive narrowness.",
      methodology:
        "Bigonial span (#172 ↔ #397) divided by bizygomatic width (#234 ↔ #454).",
    },
    {
      id: "chin_proportions",
      label: "Chin Proportions",
      category: "facial",
      value: chinToLowerThirdPct,
      displayValue: `${chinToLowerThirdPct.toFixed(1)}%`,
      unit: "% of lower third",
      normalizedScore: chinScore,
      referenceRange: "48% – 60%",
      gaugePosition: clamp(((chinToLowerThirdPct - 35) / 40) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf - 2),
      confidenceScore: clamp(baseConf - 2, 45, 94),
      source: "calculated_ratio",
      explanation:
        "Share of the lower facial third occupied by the chin below the lower lip border.",
      methodology:
        "Vertical span (#17 ↔ #152) divided by lower third span (#2 ↔ #152).",
    },
    {
      id: "facial_length",
      label: "Facial Length-to-Width Ratio",
      category: "facial",
      value: facialLengthRatio,
      displayValue: facialLengthRatio.toFixed(2),
      normalizedScore: facialLengthScore,
      referenceRange: "1.24 – 1.42",
      gaugePosition: clamp(((facialLengthRatio - 1.0) / 0.65) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf - 3),
      confidenceScore: clamp(baseConf - 3, 44, 93),
      source: "calculated_ratio",
      explanation:
        "Overall vertical elongation of the face relative to cheekbone width (morphological facial index proxy).",
      methodology:
        "Distance (#10 ↔ #152) divided by bizygomatic width (#234 ↔ #454).",
    },
    {
      id: "lower_face_proportions",
      label: "Lower-Face (Chin-to-Philtrum)",
      category: "facial",
      value: chinToPhiltrumRatio,
      displayValue: `${chinToPhiltrumRatio.toFixed(2)} : 1`,
      normalizedScore: lowerFaceScore,
      referenceRange: "1.9 : 1 – 2.7 : 1",
      gaugePosition: clamp(((chinToPhiltrumRatio - 1.1) / 2.4) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf - 2),
      confidenceScore: clamp(baseConf - 2, 45, 94),
      source: "calculated_ratio",
      explanation:
        "Compares vertical chin height to philtrum length (distance between nose base and top of upper lip).",
      methodology:
        "Chin span (#17 ↔ #152) divided by philtrum span (#2 ↔ #0).",
    },
    {
      id: "profile_geometry",
      label: "Profile Geometry (Convexity)",
      category: "facial",
      value: profileConvexityDeg,
      displayValue: `${profileConvexityDeg.toFixed(1)}°`,
      unit: "deg",
      normalizedScore: profileScore,
      referenceRange: "160° – 174°",
      gaugePosition: clamp(((profileConvexityDeg - 140) / 45) * 100, 5, 98),
      confidence: toConfidenceLevel(profileConfidence),
      confidenceScore: profileConfidence,
      source: "cv_estimate",
      explanation:
        "Assesses sagittal balance across forehead, midface, and chin projection from lateral or 3D facial geometry.",
      methodology: profileMethod,
    },
    {
      id: "facial_alignment",
      label: "Facial Alignment & Canthal Tilt",
      category: "facial",
      value: meanCanthalTilt,
      displayValue: `${meanCanthalTilt >= 0 ? "+" : ""}${meanCanthalTilt.toFixed(1)}° tilt`,
      unit: "deg",
      normalizedScore: alignmentScore,
      referenceRange: "+1.5° – +7.5° · Level axis",
      gaugePosition: clamp(((meanCanthalTilt + 6) / 18) * 100, 5, 98),
      confidence: toConfidenceLevel(baseConf),
      confidenceScore: baseConf,
      source: "cv_estimate",
      explanation:
        "Measures average eye axis inclination (canthal tilt) and horizontal parallelism between ocular and oral planes.",
      methodology:
        "Mean inclination angle of outer-to-inner eye axes (#33→#133 and #263→#362) combined with mouth commissure slope (#61↔#291) after roll normalization.",
      subValues: [
        { label: "Canthal Tilt", value: `${meanCanthalTilt >= 0 ? "+" : ""}${meanCanthalTilt.toFixed(1)}°` },
        { label: "Mouth Axis Drift", value: `${mouthSlopeDeg.toFixed(1)}°` },
      ],
    },
  ];

  // Aggregate deterministic category sub-scores (0-100)
  const harmonyIds = new Set([
    "facial_thirds",
    "fwhr",
    "eye_spacing",
    "nose_proportions",
    "facial_length",
    "lower_face_proportions",
  ]);
  const structureIds = new Set([
    "jaw_width",
    "jaw_to_cheek",
    "chin_proportions",
    "profile_geometry",
    "facial_alignment",
    "interocular_distance",
  ]);

  const avgOf = (ids: Set<string>) => {
    const subset = metrics.filter((m) => ids.has(m.id));
    return round2(
      subset.reduce((acc, m) => acc + m.normalizedScore, 0) / Math.max(1, subset.length)
    );
  };

  const facialHarmony = avgOf(harmonyIds);
  const structureScore = avgOf(structureIds);
  const facialAesthetics = round2(
    facialHarmony * 0.45 + structureScore * 0.35 + symmetryScore * 0.2
  );

  // Grooming & Presentation: reflects visual lighting clarity, camera framing poise,
  // and completeness of multi-angle presentation (never pretends to detect skincare products)
  const capturedList = Object.values(angleDetails).filter(
    (v): v is CapturedFacialAngle => Boolean(v)
  );
  const avgFrameQ =
    capturedList.reduce((acc, c) => acc + c.bestFrameQuality.overallQuality, 0) /
    Math.max(1, capturedList.length);
  const completenessBoost = Math.min(1, capturedList.length / 7) * 12;
  const groomingPresentation = round2(
    clamp(avgFrameQ * 0.78 + alignmentScore * 0.14 + completenessBoost, 45, 97.5)
  );

  return {
    metrics,
    scores: {
      facialAesthetics,
      facialHarmony,
      facialSymmetry: symmetryScore,
      groomingPresentation,
    },
  };
}
