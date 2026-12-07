import type {
  FacialScanResult,
  PhysiqueScanResult,
  VisionAIReview,
} from "@/types";
import { getSupabaseClient } from "@/lib/supabase/client";

/**
 * Captures a compact JPEG frame in memory strictly for transient Vision AI
 * analysis (not persisted to storage unless the user opts into thumbnails).
 */
export function captureAnalysisFrame(
  source: HTMLVideoElement | HTMLImageElement,
  maxWidth = 512
): string | null {
  try {
    const srcW =
      source instanceof HTMLVideoElement
        ? source.videoWidth
        : source.naturalWidth || source.width;
    const srcH =
      source instanceof HTMLVideoElement
        ? source.videoHeight
        : source.naturalHeight || source.height;
    if (!srcW || !srcH) return null;

    const scale = Math.min(1, maxWidth / srcW);
    const w = Math.max(64, Math.round(srcW * scale));
    const h = Math.max(64, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.78);
  } catch {
    return null;
  }
}

/**
 * Calls the server-side Fireworks Vision AI endpoint.
 * Gracefully returns null if FIREWORKS_API_KEY is not configured or request fails.
 */
export async function requestVisionAnalysis(params: {
  mode: "facial" | "physique";
  gender?: "male" | "female";
  images: { angle: string; dataUrl: string }[];
  geometrySummary: Record<string, number | string>;
}): Promise<VisionAIReview | null> {
  if (!params.images.length) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const sb = getSupabaseClient();
    if (sb) {
      const {
        data: { session },
      } = await sb.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
    }

    const res = await fetch("/api/vision-analyze", {
      method: "POST",
      headers,
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      available?: boolean;
      review?: VisionAIReview;
    };
    if (!data.available || !data.review) return null;
    return data.review;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function round2(n: number): number {
  return Number(Math.max(0, Math.min(100, n)).toFixed(2));
}

/**
 * Hybrid score blending for Facial scans:
 * 70% MediaPipe 3D geometry (consistent bone structure & ratios)
 * + 30% Fireworks Vision AI (skin clarity, leanness, hair/grooming, visual harmony).
 */
export function blendFacialScoresWithVision(
  baseScores: FacialScanResult["scores"],
  review: VisionAIReview
): { scores: FacialScanResult["scores"]; review: VisionAIReview } {
  const groomingSubs = review.subScores.filter((s) =>
    /skin|hair|brow|groom/i.test(s.label)
  );
  const groomingVisual =
    groomingSubs.length > 0
      ? groomingSubs.reduce((a, b) => a + b.score, 0) / groomingSubs.length
      : review.visualScore;

  const blendedFacial = round2(
    baseScores.facialAesthetics * 0.7 + review.visualScore * 0.3
  );
  const blendedHarmony = round2(
    baseScores.facialHarmony * 0.72 + review.visualScore * 0.28
  );
  const blendedGrooming = round2(
    baseScores.groomingPresentation * 0.4 + groomingVisual * 0.6
  );

  const delta = round2(blendedFacial - baseScores.facialAesthetics);

  return {
    scores: {
      ...baseScores,
      facialAesthetics: blendedFacial,
      facialHarmony: blendedHarmony,
      groomingPresentation: blendedGrooming,
    },
    review: {
      ...review,
      blendedDelta: delta,
    },
  };
}

/**
 * Hybrid score blending for Physique scans:
 * 70% MediaPipe 3D pose ratios (repeatable V-taper, symmetry, posture)
 * + 30% Fireworks Vision AI (muscular definition, leanness, visual balance).
 */
export function blendPhysiqueScoresWithVision(
  baseScores: PhysiqueScanResult["scores"],
  review: VisionAIReview
): { scores: PhysiqueScanResult["scores"]; review: VisionAIReview } {
  const blendedPhysique = round2(
    baseScores.physiquePresentation * 0.7 + review.visualScore * 0.3
  );
  const vTaperSub = review.subScores.find((s) => /taper|frame/i.test(s.label));
  const blendedVTaper = round2(
    baseScores.vTaper * 0.78 + (vTaperSub?.score ?? review.visualScore) * 0.22
  );
  const delta = round2(blendedPhysique - baseScores.physiquePresentation);

  return {
    scores: {
      ...baseScores,
      physiquePresentation: blendedPhysique,
      vTaper: blendedVTaper,
    },
    review: {
      ...review,
      blendedDelta: delta,
    },
  };
}
