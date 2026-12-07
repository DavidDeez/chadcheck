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
 * Renders a crisp 1080x1350 Kiln Espresso Brown shareable result card onto an HTML5 Canvas
 * and returns a PNG data URL (zero external services, zero DOM screenshot glitches).
 */
export function renderShareableCardDataUrl(params: {
  profile: UserProfile | null;
  facialScan: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
  format?: "portrait" | "story";
}): string {
  const {
    profile,
    facialScan,
    physiqueScan,
    summary,
    format = "portrait",
  } = params;
  const isFemale = profile?.gender === "female";
  const isStory = format === "story";
  const W = 1080;
  const H = isStory ? 1920 : 1350;
  const yOffset = isStory ? 230 : 0;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Rich Kiln Espresso Brown background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#1B120D");
  bgGrad.addColorStop(0.55, "#211610");
  bgGrad.addColorStop(1, "#160E0A");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Top Kiln thermal accent strip
  const topBar = ctx.createLinearGradient(0, 0, W, 0);
  topBar.addColorStop(0, "#462617");
  topBar.addColorStop(0.35, "#B4593E");
  topBar.addColorStop(0.65, "#E88C34");
  topBar.addColorStop(1, "#F6D992");
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, W, 8);

  // Translate vertically for 9:16 Story safe-zones (keeps content clear of IG/TikTok UI chrome)
  ctx.save();
  ctx.translate(0, yOffset);

  // Subtle warm kiln ember glow behind hero rings
  const emberGlow = ctx.createRadialGradient(310, 444, 20, 310, 444, 340);
  emberGlow.addColorStop(0, "rgba(232, 140, 52, 0.14)");
  emberGlow.addColorStop(1, "rgba(232, 140, 52, 0)");
  ctx.fillStyle = emberGlow;
  ctx.fillRect(0, 0, W, H);

  // Brand Header with Espresso Brown Sharp Jawline Geometric Emblem
  const logoGrad = ctx.createLinearGradient(72, 68, 128, 124);
  logoGrad.addColorStop(0, "#6B3E26");
  logoGrad.addColorStop(0.55, "#462617");
  logoGrad.addColorStop(1, "#26140C");
  ctx.fillStyle = logoGrad;
  ctx.strokeStyle = "rgba(140, 90, 60, 0.55)";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 72, 68, 56, 56, 16);
  ctx.fill();
  ctx.stroke();

  // Sharp chiseled jawline contour inside emblem (warm cream)
  ctx.save();
  ctx.strokeStyle = "#FAF0D7";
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

  // Jaw corner & chin ember/gold nodes
  ctx.fillStyle = "#E88C34";
  ctx.beginPath();
  ctx.arc(87, 102, 2.5, 0, Math.PI * 2);
  ctx.arc(113, 102, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#F4BE62";
  ctx.beginPath();
  ctx.arc(100, 113, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FAF0D7";
  ctx.font = '500 38px "Boska", Georgia, serif';
  ctx.fillText("ChadCheck", 146, 104);

  ctx.fillStyle = "#B8A594";
  ctx.font = '500 20px "Geist", system-ui, sans-serif';
  ctx.fillText(
    `${isFemale ? "Female" : "Male"} Aesthetic & Physique Snapshot`,
    146,
    134
  );

  // Date pill top right
  const dateText = new Date().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  ctx.fillStyle = "#261912";
  ctx.strokeStyle = "rgba(250, 240, 215, 0.14)";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, W - 310, 74, 238, 52, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#D8C7B4";
  ctx.font = '500 20px "Geist", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(dateText, W - 191, 107);

  // Main Hero Smoked Espresso Card
  ctx.fillStyle = "#261912";
  ctx.strokeStyle = "rgba(250, 240, 215, 0.14)";
  ctx.lineWidth = 2;
  drawRoundRect(ctx, 72, 178, W - 144, 536, 32);
  ctx.fill();
  ctx.stroke();

  // Concentric Kiln Thermal Rings
  const cx = 304;
  const cy = 426;
  drawRing(ctx, cx, cy, 174, 22, summary.overallScore / 100, "#E88C34", "#36251C");
  drawRing(
    ctx,
    cx,
    cy,
    140,
    18,
    (summary.facialComposite ?? 0) / 100,
    "#F4C97A",
    "#33241B"
  );
  drawRing(
    ctx,
    cx,
    cy,
    110,
    18,
    (summary.physiqueComposite ?? 0) / 100,
    "#7EC297",
    "#262E27"
  );
  drawRing(
    ctx,
    cx,
    cy,
    80,
    16,
    (summary.postureComposite ?? 0) / 100,
    "#E39B6B",
    "#33231B"
  );

  // Center 2-Decimal Score inside rings (Boska editorial numeral)
  ctx.textAlign = "center";
  ctx.fillStyle = "#FAF0D7";
  ctx.font = '500 56px "Boska", Georgia, serif';
  ctx.fillText(summary.overallScore.toFixed(2), cx, cy + 14);
  ctx.fillStyle = "#B8A594";
  ctx.font = '500 18px "Geist", system-ui, sans-serif';
  ctx.fillText("/ 100.00", cx, cy + 44);

  // Right side of hero card: Name, 10-Tier Badge, Potential, Vision AI & Category Legend
  const rx = 532;
  ctx.textAlign = "left";
  ctx.fillStyle = "#B8A594";
  ctx.font = '500 20px "Geist", system-ui, sans-serif';
  const profileMeta = [
    profile?.displayName || "Profile",
    `Segment ${summary.tierIndex + 1}/10`,
    profile?.heightCm ? `${profile.heightCm} cm` : null,
  ]
    .filter(Boolean)
    .join("   |   ");
  ctx.fillText(profileMeta, rx, 240);

  // Current Tier pill (Kiln thermal fill)
  ctx.fillStyle = "rgba(232, 140, 52, 0.16)";
  ctx.strokeStyle = "rgba(232, 140, 52, 0.42)";
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, rx, 258, 434, 58, 29);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FAF0D7";
  ctx.font = '600 25px "Geist", system-ui, sans-serif';
  ctx.fillText(summary.tier, rx + 24, 296);

  // Potential pill (Kiln Sage)
  ctx.fillStyle = "rgba(126, 194, 151, 0.14)";
  ctx.strokeStyle = "rgba(126, 194, 151, 0.36)";
  drawRoundRect(ctx, rx, 330, 434, 50, 25);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8ED4A8";
  ctx.font = '600 20px "Geist", system-ui, sans-serif';
  ctx.fillText(
    `Potential ${summary.potentialScore.toFixed(2)}  (${summary.potentialTier})`,
    rx + 22,
    362
  );

  // Optional Hybrid Vision AI badge
  const visionScore =
    facialScan?.visionReview?.visualScore ??
    physiqueScan?.visionReview?.visualScore ??
    null;
  if (visionScore !== null) {
    ctx.fillStyle = "rgba(244, 201, 122, 0.12)";
    ctx.strokeStyle = "rgba(244, 201, 122, 0.32)";
    drawRoundRect(ctx, rx, 392, 434, 42, 21);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F4C97A";
    ctx.font = '500 18px "Geist", system-ui, sans-serif';
    ctx.fillText(
      `Hybrid Vision AI Score: ${visionScore.toFixed(2)} / 100`,
      rx + 22,
      419
    );
  }

  const legend = [
    {
      label: "Facial",
      val:
        summary.facialComposite !== null
          ? `${summary.facialComposite.toFixed(2)}/100`
          : "—",
      color: "#F4C97A",
    },
    {
      label: "Physique",
      val:
        summary.physiqueComposite !== null
          ? `${summary.physiqueComposite.toFixed(2)}/100`
          : "—",
      color: "#7EC297",
    },
    {
      label: "Posture",
      val:
        summary.postureComposite !== null
          ? `${summary.postureComposite.toFixed(2)}/100`
          : "—",
      color: "#E39B6B",
    },
  ];

  const legendStartY = visionScore !== null ? 478 : 444;
  legend.forEach((item, idx) => {
    const ly = legendStartY + idx * 54;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(rx + 10, ly - 7, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FAF0D7";
    ctx.font = '500 22px "Geist", system-ui, sans-serif';
    ctx.fillText(item.label, rx + 30, ly);

    ctx.fillStyle = "#D8C7B4";
    ctx.font = '600 22px "Geist", system-ui, sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(item.val, W - 114, ly);
    ctx.textAlign = "left";
  });

  // 10-Segment Kiln Thermal Scale Strip inside bottom of Hero Card
  const stripX = 112;
  const stripY = 648;
  const stripGap = 8;
  const segW = (W - 224 - stripGap * 9) / 10;
  summary.segments.forEach((seg, i) => {
    const sx = stripX + i * (segW + stripGap);
    const isCurrent = i === summary.tierIndex;
    ctx.fillStyle = seg.color;
    ctx.globalAlpha = isCurrent ? 1 : 0.35;
    drawRoundRect(ctx, sx, isCurrent ? stripY - 4 : stripY, segW, isCurrent ? 20 : 12, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Lower 2x2 Key Highlights Grid (Gender-Calibrated)
  const thirdCard = isFemale
    ? {
        title: "Hourglass Index",
        value:
          physiqueScan?.metrics.find((m) => m.id === "v_taper_visual")
            ?.displayValue ?? "—",
        sub: "Silhouette Balance",
        accent: "#7EC297",
      }
    : {
        title: "V-Taper Index",
        value:
          physiqueScan?.metrics.find((m) => m.id === "v_taper_visual")
            ?.displayValue ?? "—",
        sub: "Upper-Body Taper",
        accent: "#7EC297",
      };

  const fourthCard =
    isFemale &&
    physiqueScan?.heightNormalizedMetrics.find(
      (m) => m.id === "manual_waist_to_hip"
    )
      ? {
          title: "Waist-to-Hip",
          value:
            physiqueScan.heightNormalizedMetrics.find(
              (m) => m.id === "manual_waist_to_hip"
            )?.displayValue ?? "—",
          sub: "Ideal 0.66 – 0.73",
          accent: "#E39B6B",
        }
      : {
          title: "Posture Score",
          value: physiqueScan
            ? `${physiqueScan.scores.posture.toFixed(2)} / 100`
            : "—",
          sub: "Alignment & Poise",
          accent: "#E39B6B",
        };

  const highlights = [
    {
      title: "Facial Symmetry",
      value:
        facialScan?.metrics.find((m) => m.id === "facial_symmetry")
          ?.displayValue ?? "—",
      sub: "Left-to-Right Balance",
      accent: "#F4C97A",
    },
    {
      title: "Facial fWHR",
      value:
        facialScan?.metrics.find((m) => m.id === "fwhr")?.displayValue ?? "—",
      sub: "Width-to-Height Ratio",
      accent: "#E88C34",
    },
    thirdCard,
    fourthCard,
  ];

  const boxW = (W - 144 - 28) / 2;
  const boxH = 212;
  highlights.forEach((h, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = 72 + col * (boxW + 28);
    const by = 746 + row * (boxH + 28);

    ctx.fillStyle = "#261912";
    ctx.strokeStyle = "rgba(250, 240, 215, 0.14)";
    ctx.lineWidth = 2;
    drawRoundRect(ctx, bx, by, boxW, boxH, 26);
    ctx.fill();
    ctx.stroke();

    // Short thermal accent bar
    ctx.fillStyle = h.accent;
    drawRoundRect(ctx, bx + 28, by + 28, 44, 6, 3);
    ctx.fill();

    ctx.fillStyle = "#D8C7B4";
    ctx.font = '500 20px "Geist", system-ui, sans-serif';
    ctx.fillText(h.title, bx + 28, by + 64);

    ctx.fillStyle = "#FAF0D7";
    ctx.font = '500 50px "Boska", Georgia, serif';
    ctx.fillText(h.value, bx + 28, by + 138);

    ctx.fillStyle = "#B8A594";
    ctx.font = '500 19px "Geist", system-ui, sans-serif';
    ctx.fillText(h.sub, bx + 28, by + 178);
  });

  ctx.restore();

  // Footer
  ctx.fillStyle = "#9C8977";
  ctx.font = '500 19px "Geist", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    "ChadCheck  |  Aesthetic & Physique Profile",
    W / 2,
    isStory ? H - 110 : H - 52
  );

  return canvas.toDataURL("image/png");
}
