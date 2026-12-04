import {
  AIInsightBundle,
  FacialScanResult,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";

/**
 * Zero-API deterministic insight engine.
 * Always available offline and whenever local Ollama is disabled or unreachable.
 * Strictly grounded in actual measured CV metrics — never invents measurements.
 */
export function generateDeterministicInsights(params: {
  profile: UserProfile | null;
  facialScan: FacialScanResult | null;
  previousFacialScan?: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
  previousPhysiqueScan?: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
}): AIInsightBundle {
  const {
    profile,
    facialScan,
    previousFacialScan,
    physiqueScan,
    previousPhysiqueScan,
    summary,
  } = params;

  const positiveObservations: string[] = [];
  const areasOfImprovement: string[] = [];
  const groomingAndStyleTips: string[] = [];
  const physiqueAndPosturePlan: string[] = [];

  if (facialScan) {
    const sorted = [...facialScan.metrics].sort(
      (a, b) => b.normalizedScore - a.normalizedScore
    );
    const topTwo = sorted.slice(0, 2);
    for (const m of topTwo) {
      positiveObservations.push(
        `Strong ${m.label.toLowerCase()} (${m.displayValue}) — sits comfortably within the balanced reference range (${m.referenceRange}).`
      );
    }

    const lowest = sorted[sorted.length - 1];
    if (lowest && lowest.normalizedScore < 78) {
      areasOfImprovement.push(
        `${lowest.label} measured ${lowest.displayValue} (reference ${lowest.referenceRange}). Hairstyling, eyewear geometry, or camera framing can visually balance this proportion.`
      );
    }

    const thirds = facialScan.metrics.find((m) => m.id === "facial_thirds");
    const jawToCheek = facialScan.metrics.find((m) => m.id === "jaw_to_cheek");
    const facialLength = facialScan.metrics.find((m) => m.id === "facial_length");

    if (facialLength && facialLength.value > 1.42) {
      groomingAndStyleTips.push(
        "Your facial length-to-width ratio leans slightly elongated — textured fringe, layered sides, or subtle side volume adds horizontal balance."
      );
    } else if (facialLength && facialLength.value < 1.24) {
      groomingAndStyleTips.push(
        "Your facial length-to-width ratio leans compact — adding slight crown height with tapered sides creates clean vertical elongation."
      );
    } else {
      groomingAndStyleTips.push(
        "Your facial length-to-width proportions are well balanced — most classic medium-tapered hairstyles will naturally complement your frame."
      );
    }

    if (jawToCheek && jawToCheek.value < 0.78) {
      groomingAndStyleTips.push(
        "With a narrower jaw-to-cheek taper, a neatly sculpted short stubble or crisp jawline beard line can visually reinforce lower-third structure."
      );
    } else {
      groomingAndStyleTips.push(
        "Keep facial hair edges clean along the mandibular line and maintain natural brow grooming to highlight your existing cheekbone-to-jaw structure."
      );
    }

    if (thirds && thirds.normalizedScore < 80) {
      groomingAndStyleTips.push(
        "Consider matching hairline styling (fringe vs swept back) to gently harmonize upper and lower facial thirds."
      );
    }
  } else {
    groomingAndStyleTips.push(
      "Complete a 7-angle Facial Scan in the Scan Centre to unlock tailored hairstyle, framing, and facial proportion insights."
    );
  }

  if (physiqueScan) {
    const vTaper = physiqueScan.metrics.find((m) => m.id === "v_taper_visual");
    const fhp = physiqueScan.postureMetrics.find(
      (m) => m.id === "forward_head_posture"
    );
    const shLevel = physiqueScan.postureMetrics.find(
      (m) => m.id === "shoulder_level"
    );

    if (physiqueScan.scores.upperBodySymmetry >= 88) {
      positiveObservations.push(
        `Clean upper-body symmetry (${physiqueScan.scores.upperBodySymmetry}%) with well-aligned left/right shoulder lines.`
      );
    }
    if (vTaper && vTaper.normalizedScore >= 80) {
      positiveObservations.push(
        `Noticeable athletic V-taper presentation (${vTaper.displayValue}) anchored to your ${physiqueScan.heightCmAtScan} cm stature.`
      );
    }

    if (fhp && fhp.value > 13) {
      areasOfImprovement.push(
        `Lateral posture shows a ${fhp.displayValue} forward-head shift — correcting cervical alignment immediately improves both profile jawline sharpness and perceived height.`
      );
      physiqueAndPosturePlan.push(
        "Daily 5-minute posture reset: chin tucks (3×12), wall angels (3×10), and band pull-aparts (3×15) to open the chest and retract the scapulae."
      );
    } else {
      physiqueAndPosturePlan.push(
        "Maintain your clean cervical stack with 2–3 weekly upper-back sessions (face pulls, chest-supported rows, and thoracic extensions)."
      );
    }

    if (shLevel && shLevel.value > 3) {
      areasOfImprovement.push(
        `Minor shoulder-level asymmetry (${shLevel.displayValue}) detected — avoid carrying heavy bags consistently on one shoulder and include unilateral dumbbell presses/rows.`
      );
    }

    if (physiqueScan.scores.vTaper < 80) {
      physiqueAndPosturePlan.push(
        "To accentuate V-taper proportions: prioritize lateral deltoid volume (cable/dumbbell lateral raises), wide-grip lat pulldowns or pull-ups, and structured upper-body tailoring."
      );
    } else {
      physiqueAndPosturePlan.push(
        "Continue progressive overload on vertical pulls and lateral delts while keeping waist composition steady to preserve your V-taper silhouette."
      );
    }
  } else {
    physiqueAndPosturePlan.push(
      "Complete a 3-angle Upper-Body Physique Scan to receive posture alignment checks and height-normalized V-taper recommendations."
    );
  }

  let progressSummary: string | undefined;
  if (facialScan && previousFacialScan) {
    const delta =
      Math.round(
        (facialScan.scores.facialAesthetics -
          previousFacialScan.scores.facialAesthetics) *
          100
      ) / 100;
    progressSummary = `Facial aesthetics presentation moved ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} pts since your prior scan.`;
  }
  if (physiqueScan && previousPhysiqueScan) {
    const pDelta =
      Math.round(
        (physiqueScan.scores.posture - previousPhysiqueScan.scores.posture) * 100
      ) / 100;
    const msg = `Posture index changed ${pDelta >= 0 ? "+" : ""}${pDelta.toFixed(2)} pts since your previous upper-body scan.`;
    progressSummary = progressSummary ? `${progressSummary} ${msg}` : msg;
  }

  const name = profile?.displayName || "there";
  let summaryText = `Hi ${name}, `;
  if (!summary.hasFacial && !summary.hasPhysique) {
    summaryText +=
      "run your first guided Facial or Physique scan in the Scan Centre to generate a precise 2-decimal rating, 10-segment tier placement, and mathematical potential projection.";
  } else {
    summaryText += `your current rating is ${summary.overallScore.toFixed(2)} / 100.00 (${summary.tier}, Segment ${summary.tierIndex + 1} of 10). `;
    if (summary.potentialGain >= 0.5) {
      summaryText += `Based on modifiable posture, physique, and grooming elasticity, your mathematical potential reaches ${summary.potentialScore.toFixed(2)} / 100.00 (${summary.potentialTier}, +${summary.potentialGain.toFixed(2)} pts upside). `;
    }
    if (summary.facialComposite !== null && summary.physiqueComposite !== null) {
      summaryText += `Breakdown: Facial ${summary.facialComposite.toFixed(2)}, Physique ${summary.physiqueComposite.toFixed(2)}, Posture ${summary.postureComposite?.toFixed(2) ?? "—"}.`;
    } else if (summary.facialComposite !== null) {
      summaryText += `Facial presentation sits at ${summary.facialComposite.toFixed(2)}/100. Add an Upper-Body Physique scan to refine your full-body potential model.`;
    } else if (summary.physiqueComposite !== null) {
      summaryText += `Physique sits at ${summary.physiqueComposite.toFixed(2)}/100 and posture at ${summary.postureComposite?.toFixed(2) ?? "—"}/100. Add a Facial scan to complete your full profile.`;
    }
  }

  if (positiveObservations.length === 0) {
    positiveObservations.push(
      "All measurements are processed 100% locally in your browser with zero external image uploads."
    );
  }
  if (areasOfImprovement.length === 0 && (facialScan || physiqueScan)) {
    areasOfImprovement.push(
      "Keep consistent front lighting and neutral posture across repeat scans for the most reliable longitudinal tracking."
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    source: "deterministic",
    summary: summaryText,
    positiveObservations,
    areasOfImprovement,
    groomingAndStyleTips,
    physiqueAndPosturePlan,
    progressSummary,
  };
}
