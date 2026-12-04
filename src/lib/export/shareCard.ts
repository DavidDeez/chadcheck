import {
  FacialScanResult,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  strokeWidth: number,
  progress: number,
  color: string,
  trackColor: string
) {
  ctx.save();
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = "round";

  ctx.strokeStyle = trackColor;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  if (progress > 0) {
    const start = -Math.PI / 2;
    const end = start + Math.min(1, Math.max(0.02, progress)) * Math.PI * 2;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, end);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders a crisp, Google Fit-inspired 1080x1350 shareable result card onto an HTML5 Canvas
 * and returns a PNG data URL (zero external services, zero DOM screenshot glitches).
 */
export function renderShareableCardDataUrl(params: {
  profile: UserProfile | null;
  facialScan: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
}): string {
  const { profile, facialScan, physiqueScan, summary } = params;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Soft Google Fit background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#F8FAFC");
  bgGrad.addColorStop(0.5, "#FFFFFF");
  bgGrad.addColorStop(1, "#EEF4FF");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative soft pastel blobs
  const blob1 = ctx.createRadialGradient(160, 120, 10, 160, 120, 320);
  blob1.addColorStop(0, "rgba(66, 133, 244, 0.12)");
  blob1.addColorStop(1, "rgba(66, 133, 244, 0)");
  ctx.fillStyle = blob1;
  ctx.fillRect(0, 0, W, H);

  const blob2 = ctx.createRadialGradient(930, 1180, 10, 930, 1180, 360);
  blob2.addColorStop(0, "rgba(52, 168, 83, 0.12)");
  blob2.addColorStop(1, "rgba(52, 168, 83, 0)");
  ctx.fillStyle = blob2;
  ctx.fillRect(0, 0, W, H);

  // Brand Header with Sharp Jawline Geometric Emblem
  const logoGrad = ctx.createLinearGradient(72, 68, 124, 120);
  logoGrad.addColorStop(0, "#1A73E8");
  logoGrad.addColorStop(0.55, "#4285F4");
  logoGrad.addColorStop(1, "#8E24AA");
  ctx.fillStyle = logoGrad;
  drawRoundRect(ctx, 72, 68, 56, 56, 16);
  ctx.fill();

  // Sharp chiseled jawline contour inside emblem
  ctx.save();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 3.8;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  ctx.beginPath();
  ctx.moveTo(84, 86);
  ctx.lineTo(87, 102);
  ctx.lineTo(97, 113);
  ctx.lineTo(103, 113);
  ctx.lineTo(113, 102);
  ctx.lineTo(116, 86);
  ctx.stroke();

  // Jaw corner & chin CV dots
  ctx.fillStyle = "#34A853";
  ctx.beginPath();
  ctx.arc(87, 102, 2.5, 0, Math.PI * 2);
  ctx.arc(113, 102, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FBBC04";
  ctx.beginPath();
  ctx.arc(100, 113, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#202124";
  ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
  ctx.fillText("ChadCheck", 146, 103);

  ctx.fillStyle = "#70757A";
  ctx.font = "500 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Privacy-First Aesthetic & Physique Snapshot", 146, 134);

  // Date & Profile pill top right
  const dateText = new Date().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#E8EAED";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, W - 310, 74, 238, 52, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5F6368";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(dateText, W - 191, 107);

  // Main Hero White Card
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#E8EAED";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 72, 184, W - 144, 520, 36);
  ctx.fill();
  ctx.stroke();

  // Concentric Google Fit Rings (Overall Purple, Facial Blue, Physique Green, Posture Orange)
  const cx = 310;
  const cy = 444;
  drawRing(ctx, cx, cy, 178, 22, summary.overallScore / 100, "#8E24AA", "#F3E8FD");
  drawRing(
    ctx,
    cx,
    cy,
    144,
    18,
    (summary.facialComposite ?? 0) / 100,
    "#4285F4",
    "#E8F0FE"
  );
  drawRing(
    ctx,
    cx,
    cy,
    114,
    18,
    (summary.physiqueComposite ?? 0) / 100,
    "#34A853",
    "#E6F4EA"
  );
  drawRing(
    ctx,
    cx,
    cy,
    84,
    16,
    (summary.postureComposite ?? 0) / 100,
    "#F97316",
    "#FEF3E6"
  );

  // Center 2-Decimal Score inside rings
  ctx.textAlign = "center";
  ctx.fillStyle = "#202124";
  ctx.font = "bold 54px system-ui, -apple-system, sans-serif";
  ctx.fillText(summary.overallScore.toFixed(2), cx, cy + 14);
  ctx.fillStyle = "#70757A";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("/ 100.00", cx, cy + 44);

  // Right side of hero card: Name, 10-Tier Badge, Mathematical Potential, Category Legend
  const rx = 540;
  ctx.textAlign = "left";
  ctx.fillStyle = "#70757A";
  ctx.font = "600 21px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${profile?.displayName || "Local Profile"} · Segment ${summary.tierIndex + 1}/10`,
    rx,
    256
  );

  // Current Tier pill
  ctx.fillStyle = summary.segments[summary.tierIndex]?.softBg || "#F3E8FD";
  drawRoundRect(ctx, rx, 272, 424, 58, 29);
  ctx.fill();
  ctx.fillStyle = summary.tierColor || "#8E24AA";
  ctx.font = "bold 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(summary.tier, rx + 24, 310);

  // Potential pill ("What You Can Become")
  ctx.fillStyle = "#E6F4EA";
  drawRoundRect(ctx, rx, 344, 424, 52, 26);
  ctx.fill();
  ctx.fillStyle = "#137333";
  ctx.font = "bold 21px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Potential: ${summary.potentialScore.toFixed(2)} · ${summary.potentialTier}`,
    rx + 22,
    378
  );

  if (profile?.heightCm) {
    ctx.fillStyle = "#5F6368";
    ctx.font = "500 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Height: ${profile.heightCm} cm (Manual)${
        profile.weightKg ? ` · ${profile.weightKg} kg` : ""
      }`,
      rx,
      432
    );
  }

  const legend = [
    {
      label: "Facial Presentation",
      val:
        summary.facialComposite !== null
          ? `${summary.facialComposite.toFixed(2)}/100`
          : "Not scanned",
      color: "#4285F4",
    },
    {
      label: "Physique Presentation",
      val:
        summary.physiqueComposite !== null
          ? `${summary.physiqueComposite.toFixed(2)}/100`
          : "Not scanned",
      color: "#34A853",
    },
    {
      label: "Posture Alignment",
      val:
        summary.postureComposite !== null
          ? `${summary.postureComposite.toFixed(2)}/100`
          : "Not scanned",
      color: "#F97316",
    },
  ];

  legend.forEach((item, idx) => {
    const ly = 486 + idx * 62;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(rx + 12, ly - 8, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#202124";
    ctx.font = "600 23px system-ui, -apple-system, sans-serif";
    ctx.fillText(item.label, rx + 34, ly);

    ctx.fillStyle = item.color;
    ctx.font = "bold 23px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(item.val, W - 116, ly);
    ctx.textAlign = "left";
  });

  // Lower 2x2 Key Highlights Grid
  const highlights = [
    {
      title: "Facial Symmetry",
      value:
        facialScan?.metrics.find((m) => m.id === "facial_symmetry")?.displayValue ?? "—",
      sub: "MediaPipe 478-pt CV Estimate",
      accent: "#4285F4",
      tint: "#E8F0FE",
    },
    {
      title: "Facial fWHR",
      value: facialScan?.metrics.find((m) => m.id === "fwhr")?.displayValue ?? "—",
      sub: "Calculated Facial Ratio",
      accent: "#4285F4",
      tint: "#E8F0FE",
    },
    {
      title: "V-Taper Visual Index",
      value:
        physiqueScan?.metrics.find((m) => m.id === "v_taper_visual")?.displayValue ?? "—",
      sub: "MediaPipe Pose Visual Estimate",
      accent: "#34A853",
      tint: "#E6F4EA",
    },
    {
      title: "Posture Score",
      value: physiqueScan ? `${physiqueScan.scores.posture.toFixed(2)} / 100` : "—",
      sub: "Cervical & Shoulder Alignment",
      accent: "#F97316",
      tint: "#FEF3E6",
    },
  ];

  const boxW = (W - 144 - 28) / 2;
  const boxH = 210;
  highlights.forEach((h, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = 72 + col * (boxW + 28);
    const by = 740 + row * (boxH + 28);

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#E8EAED";
    ctx.lineWidth = 2;
    drawRoundRect(ctx, bx, by, boxW, boxH, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = h.tint;
    drawRoundRect(ctx, bx + 28, by + 26, 220, 38, 19);
    ctx.fill();

    ctx.fillStyle = h.accent;
    ctx.font = "bold 19px system-ui, -apple-system, sans-serif";
    ctx.fillText(h.title.toUpperCase(), bx + 44, by + 51);

    ctx.fillStyle = "#202124";
    ctx.font = "bold 50px system-ui, -apple-system, sans-serif";
    ctx.fillText(h.value, bx + 28, by + 132);

    ctx.fillStyle = "#70757A";
    ctx.font = "500 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(h.sub, bx + 28, by + 174);
  });

  // Footer
  ctx.fillStyle = "#70757A";
  ctx.font = "500 19px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Processed 100% locally in-browser · Subjective entertainment rubric · Not a medical evaluation",
    W / 2,
    H - 54
  );

  return canvas.toDataURL("image/png");
}
