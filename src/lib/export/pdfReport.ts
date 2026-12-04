import { jsPDF } from "jspdf";
import {
  AIInsightBundle,
  FacialScanResult,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";

export function exportReportAsPDF(params: {
  profile: UserProfile | null;
  facialScan: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
  summary: OverallScoreSummary;
  insights: AIInsightBundle;
}): void {
  const { profile, facialScan, physiqueScan, summary, insights } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Header Banner
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y - 16, pageWidth - margin * 2, 74, 12, 12, "F");
  doc.setDrawColor(232, 234, 237);
  doc.roundedRect(margin, y - 16, pageWidth - margin * 2, 74, 12, 12, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(32, 33, 36);
  doc.text("ChadCheck Aesthetic & Physique Report", margin + 18, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(112, 117, 122);
  const userMeta = profile
    ? `${profile.displayName} · Age ${profile.age} · Height ${profile.heightCm} cm (User Entered)${
        profile.weightKg ? ` · ${profile.weightKg} kg` : ""
      }`
    : "Local Guest Profile";
  doc.text(userMeta, margin + 18, y + 32);
  doc.text(
    `Generated ${new Date().toLocaleDateString()} · 100% Local On-Device Analysis`,
    margin + 18,
    y + 47
  );

  y += 82;

  // Overall Aesthetic Profile Card (2-Decimal + 10-Tier + Mathematical Potential)
  doc.setFillColor(243, 232, 253);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 92, 10, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(142, 36, 170);
  doc.text(
    `OVERALL AESTHETIC PROFILE (10-SEGMENT SUBJECTIVE RUBRIC · SEGMENT ${summary.tierIndex + 1}/10)`,
    margin + 16,
    y + 20
  );

  doc.setFontSize(23);
  doc.setTextColor(32, 33, 36);
  doc.text(`${summary.overallScore.toFixed(2)} / 100.00`, margin + 16, y + 48);

  doc.setFontSize(13);
  doc.setTextColor(142, 36, 170);
  doc.text(`Current Tier: ${summary.tier}`, margin + 180, y + 42);

  doc.setFontSize(11);
  doc.setTextColor(19, 115, 51);
  doc.text(
    `Mathematical Potential: ${summary.potentialScore.toFixed(2)} / 100.00 -> ${summary.potentialTier} (+${summary.potentialGain.toFixed(2)} pts upside)`,
    margin + 16,
    y + 68
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 95, 100);
  doc.text(
    "Note: Entertainment-oriented rubric; attractiveness is subjective and not a medical metric.",
    margin + 16,
    y + 83
  );

  y += 110;

  // Category Score Row
  const cats = [
    {
      label: "Facial",
      value:
        summary.facialComposite !== null
          ? `${summary.facialComposite.toFixed(2)}/100`
          : "—",
      color: [66, 133, 244] as [number, number, number],
    },
    {
      label: "Physique",
      value:
        summary.physiqueComposite !== null
          ? `${summary.physiqueComposite.toFixed(2)}/100`
          : "—",
      color: [52, 168, 83] as [number, number, number],
    },
    {
      label: "Posture",
      value:
        summary.postureComposite !== null
          ? `${summary.postureComposite.toFixed(2)}/100`
          : "—",
      color: [249, 115, 22] as [number, number, number],
    },
  ];
  const cardW = (pageWidth - margin * 2 - 20) / 3;
  cats.forEach((c, idx) => {
    const x = margin + idx * (cardW + 10);
    doc.setDrawColor(232, 234, 237);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, cardW, 54, 8, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...c.color);
    doc.text(c.label.toUpperCase(), x + 12, y + 18);
    doc.setFontSize(17);
    doc.setTextColor(32, 33, 36);
    doc.text(c.value, x + 12, y + 42);
  });

  y += 76;

  // Helper to render metric section
  const renderMetricSection = (
    title: string,
    accent: [number, number, number],
    items: {
      label: string;
      displayValue: string;
      referenceRange: string;
      confidence: string;
      source: string;
    }[]
  ) => {
    ensureSpace(44);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...accent);
    doc.text(title, margin, y);
    y += 16;

    doc.setDrawColor(232, 234, 237);
    doc.line(margin, y - 6, pageWidth - margin, y - 6);

    for (const item of items) {
      ensureSpace(24);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(32, 33, 36);
      doc.text(item.label, margin, y + 8);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(60, 64, 67);
      doc.text(item.displayValue, margin + 205, y + 8);

      doc.setTextColor(112, 117, 122);
      doc.setFontSize(8.5);
      const sourceTag =
        item.source === "user_entered"
          ? "User Entered"
          : item.source === "cv_estimate"
            ? "CV Estimate"
            : "Calc Ratio";
      doc.text(`Ref: ${item.referenceRange}`, margin + 305, y + 8);
      doc.text(`${sourceTag} · ${item.confidence}`, pageWidth - margin, y + 8, {
        align: "right",
      });
      y += 19;
    }
    y += 12;
  };

  if (facialScan) {
    renderMetricSection("Facial Analysis (MediaPipe Face Landmarker)", [66, 133, 244], facialScan.metrics);
  }
  if (physiqueScan) {
    renderMetricSection("Physique Proportions (MediaPipe Pose Landmarker)", [52, 168, 83], physiqueScan.metrics);
    renderMetricSection("Posture Alignment", [249, 115, 22], physiqueScan.postureMetrics);
    renderMetricSection("Height-Normalized Body Proportions", [52, 168, 83], physiqueScan.heightNormalizedMetrics);
  }

  // Recommendations section
  ensureSpace(90);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(142, 36, 170);
  doc.text(
    `Actionable Recommendations (${
      insights.source === "ollama" ? `Local Ollama: ${insights.modelName}` : "Deterministic Engine"
    })`,
    margin,
    y
  );
  y += 18;

  const bullets = [
    ...insights.positiveObservations.map((t) => `[Strength] ${t}`),
    ...insights.areasOfImprovement.map((t) => `[Focus] ${t}`),
    ...insights.groomingAndStyleTips.map((t) => `[Grooming] ${t}`),
    ...insights.physiqueAndPosturePlan.map((t) => `[Physique/Posture] ${t}`),
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(32, 33, 36);
  for (const b of bullets) {
    const lines = doc.splitTextToSize(`• ${b}`, pageWidth - margin * 2);
    ensureSpace(lines.length * 13 + 6);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 5;
  }

  // Footer disclaimer
  ensureSpace(36);
  y += 10;
  doc.setFontSize(8);
  doc.setTextColor(112, 117, 122);
  doc.text(
    "Privacy & Scientific Disclaimer: Visual camera metrics are computer-vision estimates, not medical or clinical measurements. All processing occurred locally on your device.",
    margin,
    y,
    { maxWidth: pageWidth - margin * 2 }
  );

  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`chadcheck-report-${dateStamp}.pdf`);
}
