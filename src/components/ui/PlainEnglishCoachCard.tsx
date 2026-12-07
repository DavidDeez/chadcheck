"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, MessageSquareText } from "lucide-react";
import type {
  FacialScanResult,
  MetricDetail,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserGender,
} from "@/types";

interface PlainEnglishCoachCardProps {
  mode: "facial" | "physique";
  facialScan?: FacialScanResult | null;
  physiqueScan?: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
  gender?: UserGender;
  heightCm?: number;
}

const PLAIN_LABELS: Record<
  string,
  { male: string; female: string; tipMale: string; tipFemale: string }
> = {
  facial_symmetry: {
    male: "left-to-right facial balance",
    female: "left-to-right facial balance",
    tipMale: "even eyebrow grooming, balanced haircut volume, and sleeping on your back",
    tipFemale: "balanced brow shaping, flattering hair parting, and sleeping on your back",
  },
  facial_thirds: {
    male: "forehead, mid-face, and lower-face balance",
    female: "forehead, mid-face, and lower-face balance",
    tipMale: "choosing a hairstyle height and beard length that visually balances your face thirds",
    tipFemale: "choosing bangs, hair volume, or brow arch height that balances your face thirds",
  },
  fwhr: {
    male: "face width-to-height proportions",
    female: "face width-to-height proportions",
    tipMale: "keeping facial puffiness low (hydration, sleep, lean body fat) and choosing the right side-hair length",
    tipFemale: "framing your cheekbones with layered hair and keeping facial puffiness low",
  },
  interocular_distance: {
    male: "eye-to-face spacing",
    female: "eye-to-face spacing",
    tipMale: "clean eyebrow spacing so your eyes look naturally framed",
    tipFemale: "tailored eyebrow spacing and eye-framing makeup/styling",
  },
  eye_spacing: {
    male: "gap between your eyes",
    female: "gap between your eyes",
    tipMale: "keeping the inner brows neatly shaped to balance eye spacing",
    tipFemale: "shaping the inner brows and lash/liner placement to balance eye spacing",
  },
  canthal_tilt: {
    male: "eye tilt and alertness",
    female: "eye tilt and alertness",
    tipMale: "good sleep, under-eye skincare, and well-groomed eyebrows that lift the outer eye area",
    tipFemale: "rested under-eye care and a subtle outer brow lift to brighten your eye area",
  },
  nose_proportions: {
    male: "nose-to-face balance",
    female: "nose-to-face balance",
    tipMale: "balancing the middle of your face with complementary brow and hairstyle framing",
    tipFemale: "balancing the center of your face with soft cheek/hair framing",
  },
  jaw_width: {
    male: "jawline width and strength",
    female: "jawline contour and softness",
    tipMale: "leaning down to sharpen the jaw edge and using clean beard/stubble lining under the jaw",
    tipFemale: "reducing facial puffiness and using face-framing layers to highlight a clean V-line",
  },
  jaw_to_cheek: {
    male: "jawline-to-cheekbone taper",
    female: "cheekbone-to-jaw V-line taper",
    tipMale: "sharpening cheek-to-jaw definition through lower body fat, posture, and crisp jaw grooming",
    tipFemale: "highlighting cheekbone contour and keeping the lower face lean and relaxed",
  },
  chin_proportions: {
    male: "chin balance",
    female: "chin balance",
    tipMale: "upright neck posture and subtle chin-area beard shaping if needed",
    tipFemale: "relaxed upright head posture to keep the chin and neckline clean",
  },
  facial_length: {
    male: "overall face shape length",
    female: "overall face shape length",
    tipMale: "picking a haircut with the right height-to-side-width ratio for your face shape",
    tipFemale: "picking hair length and side volume that complements your face length",
  },
  lower_face: {
    male: "chin-to-upper-lip balance",
    female: "chin-to-upper-lip balance",
    tipMale: "keeping facial hair neat around the mouth and maintaining relaxed lip/jaw posture",
    tipFemale: "hydrated lip care and relaxed jaw/neck posture",
  },
  profile_convexity: {
    male: "side-profile alignment",
    female: "side-profile alignment",
    tipMale: "fixing forward-head posture so your neck and jawline project cleanly from the side",
    tipFemale: "upright neck and chin posture for a crisp, graceful side profile",
  },
  v_taper_visual: {
    male: "shoulder-to-waist V-taper",
    female: "hourglass waist-to-hip silhouette",
    tipMale: "building side delts and lats while keeping your waist trim",
    tipFemale: "glute/hip training paired with a lean, toned core to accentuate your waist-to-hip curve",
  },
  shoulder_to_waist_visual: {
    male: "broad shoulder-to-waist ratio",
    female: "balanced shoulder-to-hip proportion",
    tipMale: "prioritizing lateral raises, pull-ups/pulldowns, and waist leanness",
    tipFemale: "balancing upper-body tone with lower-body glute/hip shaping",
  },
  upper_body_symmetry: {
    male: "left-to-right shoulder and arm symmetry",
    female: "left-to-right shoulder and body symmetry",
    tipMale: "adding unilateral dumbbell/cable work to even out both sides",
    tipFemale: "unilateral strength work and stretching tight shoulder/hip muscles",
  },
  forward_head: {
    male: "neck and head posture",
    female: "neck and head posture",
    tipMale: "daily chin tucks, thoracic extensions, and pulling your shoulders back",
    tipFemale: "daily chin tucks, chest openers, and standing tall with relaxed shoulders",
  },
  shoulder_level: {
    male: "level, even shoulders",
    female: "level, even shoulders",
    tipMale: "avoiding heavy one-sided bags and adding scapular stability drills",
    tipFemale: "avoiding one-sided bag strain and doing light upper-back mobility work",
  },
  plumb_alignment: {
    male: "upright torso alignment",
    female: "upright posture and poise",
    tipMale: "core bracing and glute/back strengthening to keep your torso stacked over your hips",
    tipFemale: "core engagement and upper-back posture drills for a poised, upright stance",
  },
};

function humanName(metric: MetricDetail, isFemale: boolean): string {
  const mapped = PLAIN_LABELS[metric.id];
  if (mapped) return isFemale ? mapped.female : mapped.male;
  return metric.label.toLowerCase();
}

function humanTip(metric: MetricDetail, isFemale: boolean): string {
  const mapped = PLAIN_LABELS[metric.id];
  if (mapped) return isFemale ? mapped.tipFemale : mapped.tipMale;
  return `focusing on ${metric.label.toLowerCase()}`;
}

function joinNatural(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

export function PlainEnglishCoachCard({
  mode,
  facialScan,
  physiqueScan,
  summary,
  gender = "male",
  heightCm,
}: PlainEnglishCoachCardProps) {
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const isFemale = gender === "female";

  const { plainParagraph, superPrompt } = useMemo(() => {
    const allMetrics: MetricDetail[] =
      mode === "facial"
        ? (facialScan?.metrics ?? [])
        : [
            ...(physiqueScan?.metrics ?? []),
            ...(physiqueScan?.postureMetrics ?? []),
          ];

    const ranked = [...allMetrics].sort(
      (a, b) => b.normalizedScore - a.normalizedScore
    );
    const topMetrics = ranked.slice(0, 3);
    const bottomMetrics = [...ranked].reverse().slice(0, 2);

    const topNames = topMetrics.map((m) => humanName(m, isFemale));
    const bottomNames = bottomMetrics.map((m) => humanName(m, isFemale));
    const bottomTips = bottomMetrics.map((m) => humanTip(m, isFemale));

    const visionReview =
      mode === "facial" ? facialScan?.visionReview : physiqueScan?.visionReview;

    const subjectWord = mode === "facial" ? "face" : "physique";
    const strengthSentence =
      topNames.length > 0
        ? `In simple terms, your ${subjectWord} scored ${summary.overallScore.toFixed(2)}/100 (${summary.tier}), and you did best in ${joinNatural(topNames)} — these are already working strongly in your favor.`
        : `In simple terms, your ${subjectWord} scored ${summary.overallScore.toFixed(2)}/100 (${summary.tier}).`;

    const improveSentence =
      bottomNames.length > 0
        ? `Where you have the biggest room to improve is ${joinNatural(bottomNames)}. You can make noticeable gains here by ${joinNatural(bottomTips)}, which can realistically lift your score toward your ${summary.potentialScore.toFixed(2)} (${summary.potentialTier}) ceiling.`
        : `Consistent grooming, lighting, posture, and fitness habits will help you climb toward your ${summary.potentialScore.toFixed(2)} (${summary.potentialTier}) ceiling.`;

    const visionAddon = visionReview?.summary
      ? ` Visual check: ${visionReview.summary}`
      : "";

    const paragraph = `${strengthSentence} ${improveSentence}${visionAddon}`;

    // Build Super-Prompt for ChatGPT / Gemini / Claude
    const metricsLines = ranked
      .map(
        (m) =>
          `- ${m.label}: ${m.displayValue} (Score: ${m.normalizedScore.toFixed(1)}/100 | Ideal range: ${m.referenceRange})`
      )
      .join("\n");

    const visionBlock = visionReview
      ? `\nVisual AI Notes:\n- Visual Score: ${visionReview.visualScore.toFixed(2)}/100\n- Summary: ${visionReview.summary}\n- Strengths: ${visionReview.strengths.join("; ") || "N/A"}\n- Improvements: ${visionReview.improvements.join("; ") || "N/A"}\n`
      : "";

    const focusPrompt =
      mode === "facial"
        ? isFemale
          ? `1. Explain my scan results in simple, everyday language (no confusing jargon) — what are my strongest natural features and what is holding my score back the most?
2. Recommend the best hairstyles, bangs/parting, eyebrow shape, and subtle styling or skincare habits tailored specifically to my face proportions and jaw-to-cheek ratio.
3. Give me a realistic 30-day and 90-day glow-up routine ranked by highest visual impact (skincare, de-puffing, posture, hair, brows).
4. Tell me which 2 metrics I should focus on first to reach my ${summary.potentialScore.toFixed(2)} potential ceiling.`
          : `1. Explain my scan results in simple, everyday language (no confusing jargon) — what are my strongest natural features and what is holding my score back the most?
2. Recommend the best haircut styles, facial hair / beard lining, and eyebrow grooming tailored specifically to my face shape, fWHR, and jawline ratio.
3. Give me a realistic 30-day and 90-day glow-up routine ranked by highest visual impact (leanness/de-bloating, skincare, neck/jaw posture, grooming).
4. Tell me which 2 metrics I should focus on first to reach my ${summary.potentialScore.toFixed(2)} potential ceiling.`
        : isFemale
          ? `1. Explain my physique & posture scan results in simple, everyday language — what is already strong and what is holding my score back?
2. Build a practical 4-day weekly workout & posture routine tailored to improving my hourglass waist-to-hip balance, tone, and upright poise.
3. Give me simple nutrition and recovery habits to improve definition without losing healthy proportion.
4. Tell me the top 2 habits that will move me closest to my ${summary.potentialScore.toFixed(2)} potential ceiling in 90 days.`
          : `1. Explain my physique & posture scan results in simple, everyday language — what is already strong and what is holding my score back?
2. Build a practical 4-day weekly gym & posture routine focused on my V-taper (side delts, lats, upper chest), symmetry, and fixing any forward-head/rounded-shoulder posture.
3. Give me simple nutrition and body-recomposition targets to sharpen my frame and waist-to-shoulder ratio.
4. Tell me the top 2 habits that will move me closest to my ${summary.potentialScore.toFixed(2)} potential ceiling in 90 days.`;

    const prompt = `Act as an honest, encouraging, top-tier personal aesthetics, grooming, and fitness coach. Speak in plain, everyday English — avoid heavy scientific jargon unless you explain it simply.

Here are my real ${mode === "facial" ? "Facial" : "Physique & Posture"} Scan results from ChadCheck:
- Profile: ${isFemale ? "Female" : "Male"}${heightCm ? ` | Height: ${heightCm} cm` : ""}
- Overall Score: ${summary.overallScore.toFixed(2)} / 100 (${summary.tier})
- Projected Potential Ceiling: ${summary.potentialScore.toFixed(2)} / 100 (${summary.potentialTier})
- Top Strengths: ${topNames.join(", ") || "N/A"}
- Biggest Improvement Areas: ${bottomNames.join(", ") || "N/A"}

Detailed Measurements (ranked strongest to weakest):
${metricsLines}
${visionBlock}
Based on my exact numbers above, please help me with:
${focusPrompt}

Keep your advice realistic, natural (non-surgical), specific to my exact measurements, and easy to follow.`;

    return { plainParagraph: paragraph, superPrompt: prompt };
  }, [facialScan, physiqueScan, mode, summary, isFemale, heightCm]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(superPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback textarea copy for older mobile browsers
      const ta = document.createElement("textarea");
      ta.value = superPrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <section className="fit-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-well bg-paper border border-rule text-ink flex items-center justify-center shrink-0">
            <MessageSquareText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl text-ink">
              What This Means in Plain English
            </h2>
            <p className="text-xs text-muted">
              Simple summary of where you did well and where to improve
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyPrompt}
          className="btn-kiln-primary text-xs min-h-[38px] px-4 shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Copied for ChatGPT / Gemini
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy AI Coach Super-Prompt
            </>
          )}
        </button>
      </div>

      {/* Plain-English Paragraph */}
      <div className="rounded-well bg-paper border border-rule p-4">
        <p className="text-sm leading-relaxed text-ink-2">{plainParagraph}</p>
      </div>

      {/* Expandable Super-Prompt Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <p className="text-xs text-muted">
          Want a deeper breakdown, custom haircut/workout plan, or step-by-step advice? Copy the super-prompt above and paste it into ChatGPT, Gemini, or Claude.
        </p>
        <button
          type="button"
          onClick={() => setShowPrompt((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
        >
          {showPrompt ? (
            <>
              Hide Prompt <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Preview Prompt <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {showPrompt && (
        <div className="rounded-well bg-paper border border-rule p-3.5 space-y-2">
          <pre className="text-xs text-ink-2 whitespace-pre-wrap font-sans leading-relaxed max-h-64 overflow-y-auto">
            {superPrompt}
          </pre>
        </div>
      )}
    </section>
  );
}
