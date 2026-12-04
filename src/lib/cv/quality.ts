import { FrameQualityMetrics, NormalizedLandmark } from "@/types";

let analysisCanvas: HTMLCanvasElement | null = null;
let analysisCtx: CanvasRenderingContext2D | null = null;

function getScratchContext(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!analysisCanvas) {
    analysisCanvas = document.createElement("canvas");
    analysisCtx = analysisCanvas.getContext("2d", { willReadFrequently: true });
  }
  if (analysisCanvas.width !== width || analysisCanvas.height !== height) {
    analysisCanvas.width = width;
    analysisCanvas.height = height;
  }
  return analysisCtx;
}

/**
 * Evaluates video frame brightness (mean luminance) and sharpness (Laplacian variance)
 * on a downsampled 160x120 ROI to keep frame evaluation under ~2ms on mobile/desktop.
 */
export function evaluateImageQuality(
  video: HTMLVideoElement,
  roi?: { x: number; y: number; w: number; h: number }
): { brightness: number; blurScore: number; warnings: string[] } {
  const sampleW = 160;
  const sampleH = 120;
  const ctx = getScratchContext(sampleW, sampleH);
  if (!ctx || video.videoWidth === 0 || video.videoHeight === 0) {
    return { brightness: 0, blurScore: 0, warnings: ["Camera stream not ready"] };
  }

  const sx = roi ? Math.max(0, roi.x * video.videoWidth) : 0;
  const sy = roi ? Math.max(0, roi.y * video.videoHeight) : 0;
  const sw = roi
    ? Math.min(video.videoWidth - sx, Math.max(32, roi.w * video.videoWidth))
    : video.videoWidth;
  const sh = roi
    ? Math.min(video.videoHeight - sy, Math.max(32, roi.h * video.videoHeight))
    : video.videoHeight;

  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  const gray = new Float32Array(sampleW * sampleH);
  let sumLum = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // Rec. 709 perceived luminance
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    gray[p] = lum;
    sumLum += lum;
  }
  const brightness = sumLum / gray.length;

  // 4-neighbor discrete Laplacian variance as a fast focus/sharpness estimator
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    const row = y * sampleW;
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = row + x;
      const lap =
        gray[idx - sampleW] +
        gray[idx + sampleW] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }

  const meanLap = lapSum / Math.max(1, count);
  const variance = Math.max(0, lapSqSum / Math.max(1, count) - meanLap * meanLap);

  const warnings: string[] = [];
  if (brightness < 58) {
    warnings.push("Lighting is too dim — face a window or turn on a front light");
  } else if (brightness > 222) {
    warnings.push("Frame is overexposed — reduce direct glare behind or onto your face");
  }

  if (variance < 32) {
    warnings.push("Image appears blurry — hold still and clean camera lens");
  }

  return {
    brightness: Math.round(brightness * 10) / 10,
    blurScore: Math.round(variance * 10) / 10,
    warnings,
  };
}

/**
 * Computes inter-frame landmark stability (0-100). Higher means less movement.
 */
export function computeLandmarkStability(
  current: NormalizedLandmark[],
  previous: NormalizedLandmark[] | null,
  sampleIndices?: number[]
): number {
  if (!previous || previous.length !== current.length || current.length === 0) {
    return 50;
  }
  const indices =
    sampleIndices ??
    Array.from({ length: Math.min(24, current.length) }, (_, i) =>
      Math.floor((i * current.length) / Math.min(24, current.length))
    );

  let totalDist = 0;
  for (const idx of indices) {
    const a = current[idx];
    const b = previous[idx];
    if (!a || !b) continue;
    totalDist += Math.hypot(a.x - b.x, a.y - b.y);
  }
  const meanMotion = totalDist / Math.max(1, indices.length);
  // Motion <= 0.002 is rock steady (100); motion >= 0.025 is excessive (0)
  const normalized = 1 - Math.min(1, Math.max(0, (meanMotion - 0.002) / 0.023));
  return Math.round(normalized * 100);
}

/**
 * Evaluates how well a face bounding box is centered and sized inside the guide circle.
 */
export function evaluateFaceFraming(landmarks: NormalizedLandmark[]): {
  framingScore: number;
  roi: { x: number; y: number; w: number; h: number };
  warnings: string[];
} {
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (const lm of landmarks) {
    if (lm.x < minX) minX = lm.x;
    if (lm.x > maxX) maxX = lm.x;
    if (lm.y < minY) minY = lm.y;
    if (lm.y > maxY) maxY = lm.y;
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const warnings: string[] = [];
  let score = 100;

  if (height < 0.28) {
    warnings.push("Move slightly closer to the camera");
    score -= 35;
  } else if (height > 0.78) {
    warnings.push("Move slightly further back so your full face fits inside the ring");
    score -= 35;
  }

  const centerOffset = Math.hypot(centerX - 0.5, centerY - 0.48);
  if (centerOffset > 0.18) {
    warnings.push("Center your face inside the circular guide");
    score -= 30;
  }

  if (minX < 0.04 || maxX > 0.96 || minY < 0.04 || maxY > 0.96) {
    warnings.push("Keep your entire face inside the camera frame");
    score -= 40;
  }

  return {
    framingScore: Math.max(0, Math.min(100, Math.round(score))),
    roi: { x: minX, y: minY, w: width, h: height },
    warnings,
  };
}

/**
 * Combines image quality, stability, and framing into a single FrameQualityMetrics record.
 */
export function combineFrameQuality(
  imageQ: { brightness: number; blurScore: number; warnings: string[] },
  stabilityScore: number,
  framingScore: number,
  framingWarnings: string[]
): FrameQualityMetrics {
  const warnings = [...imageQ.warnings, ...framingWarnings];
  if (stabilityScore < 55) {
    warnings.push("Hold steady while capturing");
  }

  // Optimal brightness centered around ~135
  const brightnessScore = Math.max(
    0,
    100 - Math.abs(imageQ.brightness - 135) * 0.95
  );
  // Sharpness score saturating at Laplacian variance ~200
  const sharpnessScore = Math.min(100, (imageQ.blurScore / 180) * 100);

  const overallQuality = Math.round(
    brightnessScore * 0.28 +
      sharpnessScore * 0.28 +
      stabilityScore * 0.22 +
      framingScore * 0.22
  );

  return {
    brightness: imageQ.brightness,
    blurScore: imageQ.blurScore,
    stabilityScore,
    framingScore,
    overallQuality: Math.max(0, Math.min(100, overallQuality)),
    warnings,
  };
}
