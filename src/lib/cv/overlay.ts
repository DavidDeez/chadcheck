import { NormalizedLandmark } from "@/types";

// Key anatomical contours for lightweight, crisp Google Fit-style landmark visualization
const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109, 10,
];

const LEFT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398, 362];
const RIGHT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33];
const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4, 1, 2];
const LIPS_OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61];

const POSE_CONNECTIONS: [number, number][] = [
  [11, 12], // Shoulders
  [11, 23], // Left torso
  [12, 24], // Right torso
  [23, 24], // Hips
  [11, 13], // Left upper arm
  [13, 15], // Left forearm
  [12, 14], // Right upper arm
  [14, 16], // Right forearm
  [7, 11], // Left ear-shoulder posture line
  [8, 12], // Right ear-shoulder posture line
  [0, 11], // Head to left shoulder
  [0, 12], // Head to right shoulder
];

function drawPath(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  indices: number[],
  w: number,
  h: number,
  mirror: boolean
) {
  ctx.beginPath();
  let started = false;
  for (const idx of indices) {
    const lm = landmarks[idx];
    if (!lm) continue;
    const x = (mirror ? 1 - lm.x : lm.x) * w;
    const y = lm.y * h;
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}

/**
 * Draws the Google Fit-inspired circular scanning ring + live facial mesh landmarks.
 */
export function drawFaceScanOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  landmarks: NormalizedLandmark[] | null,
  options: {
    mirror: boolean;
    aligned: boolean;
    qualityOk: boolean;
    captureProgress: number; // 0..1 for current angle
    completedSteps: number;
    totalSteps: number;
  }
) {
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.48;
  // Wide, comfortable scan circle so any face fits easily on mobile & desktop
  const radius = Math.min(w, h) * 0.43;

  // Soft vignette mask outside circular guide
  ctx.save();
  ctx.fillStyle = "rgba(11, 15, 23, 0.34)";
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();

  // Base circular guide ring
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Dynamic alignment + capture progress arc
  const ringColor = !landmarks
    ? "#EA4335"
    : options.aligned && options.qualityOk
      ? "#34A853"
      : options.aligned
        ? "#FBBC04"
        : "#4285F4";

  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.strokeStyle = ringColor;
  const startAngle = -Math.PI / 2;
  const sweep = Math.max(0.08, options.captureProgress) * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 5, startAngle, startAngle + sweep);
  ctx.stroke();

  // Subtle step tick segments around outer halo
  const stepArc = (Math.PI * 2) / options.totalSteps;
  for (let i = 0; i < options.totalSteps; i++) {
    const a0 = startAngle + i * stepArc + 0.06;
    const a1 = startAngle + (i + 1) * stepArc - 0.06;
    ctx.lineWidth = 3;
    ctx.strokeStyle =
      i < options.completedSteps
        ? "#34A853"
        : i === options.completedSteps
          ? "#4285F4"
          : "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 12, a0, a1);
    ctx.stroke();
  }
  ctx.restore();

  if (!landmarks || landmarks.length < 468) return;

  // Draw crisp face geometry contours & key anthropometric points
  ctx.save();
  ctx.strokeStyle = options.aligned
    ? "rgba(52, 168, 83, 0.85)"
    : "rgba(66, 133, 244, 0.8)";
  ctx.lineWidth = 1.6;
  drawPath(ctx, landmarks, FACE_OVAL_INDICES, w, h, options.mirror);
  drawPath(ctx, landmarks, LEFT_EYE, w, h, options.mirror);
  drawPath(ctx, landmarks, RIGHT_EYE, w, h, options.mirror);
  drawPath(ctx, landmarks, NOSE_BRIDGE, w, h, options.mirror);
  drawPath(ctx, landmarks, LIPS_OUTER, w, h, options.mirror);

  // Midline axis
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  drawPath(ctx, landmarks, [10, 9, 168, 1, 2, 152], w, h, options.mirror);
  ctx.setLineDash([]);

  // Key landmark dots
  const keyDots = [10, 9, 1, 2, 152, 234, 454, 172, 397, 33, 133, 362, 263, 61, 291];
  ctx.fillStyle = "#FFFFFF";
  for (const idx of keyDots) {
    const lm = landmarks[idx];
    if (!lm) continue;
    const x = (options.mirror ? 1 - lm.x : lm.x) * w;
    const y = lm.y * h;
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the upper-body pose skeleton overlay with posture plumb line.
 */
export function drawPoseScanOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  landmarks: NormalizedLandmark[] | null,
  options: {
    mirror: boolean;
    ready: boolean;
    captureProgress: number;
  }
) {
  ctx.clearRect(0, 0, w, h);

  // Subtle upper-body framing rectangle
  ctx.save();
  const padX = w * 0.14;
  const padY = h * 0.08;
  ctx.strokeStyle = options.ready
    ? "rgba(52, 168, 83, 0.85)"
    : "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);
  ctx.setLineDash([]);
  ctx.restore();

  if (!landmarks || landmarks.length < 25) return;

  ctx.save();
  // Skeleton connections
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.strokeStyle = options.ready ? "#34A853" : "#4285F4";

  for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
    const a = landmarks[aIdx];
    const b = landmarks[bIdx];
    if (!a || !b) continue;
    if ((a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
    const ax = (options.mirror ? 1 - a.x : a.x) * w;
    const ay = a.y * h;
    const bx = (options.mirror ? 1 - b.x : b.x) * w;
    const by = b.y * h;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // Vertical posture plumb line between mid-shoulder and mid-hip
  const shL = landmarks[11];
  const shR = landmarks[12];
  const hipL = landmarks[23];
  const hipR = landmarks[24];
  if (shL && shR && hipL && hipR) {
    const mx1 = (options.mirror ? 1 - (shL.x + shR.x) / 2 : (shL.x + shR.x) / 2) * w;
    const my1 = ((shL.y + shR.y) / 2) * h;
    const mx2 = (options.mirror ? 1 - (hipL.x + hipR.x) / 2 : (hipL.x + hipR.x) / 2) * w;
    const my2 = ((hipL.y + hipR.y) / 2) * h;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#F97316";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx1, my1);
    ctx.lineTo(mx2, my2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Joint nodes
  const jointIndices = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24];
  for (const idx of jointIndices) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 1) < 0.35) continue;
    const x = (options.mirror ? 1 - lm.x : lm.x) * w;
    const y = lm.y * h;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = options.ready ? "#34A853" : "#4285F4";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Top progress bar during capture hold
  if (options.captureProgress > 0) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
    ctx.fillRect(padX, padY - 12, w - padX * 2, 6);
    ctx.fillStyle = "#34A853";
    ctx.fillRect(padX, padY - 12, (w - padX * 2) * options.captureProgress, 6);
  }
  ctx.restore();
}
