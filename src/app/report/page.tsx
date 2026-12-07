"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileBarChart2,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { LiquidRatingOrb } from "@/components/ui/LiquidRatingOrb";
import { CategoryPill, ConfidenceBadge, SourceBadge } from "@/components/ui/Badge";
import { TierScale } from "@/components/ui/TierScale";
import { EmptyState } from "@/components/ui/EmptyState";
import { exportReportAsPDF } from "@/lib/export/pdfReport";
import { renderShareableCardDataUrl } from "@/lib/export/shareCard";

export default function FullReportPage() {
  const {
    isAdmin,
    profile,
    latestFacialScan,
    latestPhysiqueScan,
    facialScans,
    physiqueScans,
    overallSummary,
    insights,
    refreshInsights,
    refreshingInsights,
  } = useApp();

  const [shareCardUrl, setShareCardUrl] = useState<string>("");
  const [cardFormat, setCardFormat] = useState<"portrait" | "story">("portrait");
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!overallSummary.hasFacial && !overallSummary.hasPhysique) {
      setShareCardUrl("");
      return;
    }
    const url = renderShareableCardDataUrl({
      profile,
      facialScan: latestFacialScan,
      physiqueScan: latestPhysiqueScan,
      summary: overallSummary,
      format: cardFormat,
    });
    setShareCardUrl(url);
  }, [profile, latestFacialScan, latestPhysiqueScan, overallSummary, cardFormat]);

  if (!overallSummary.hasFacial && !overallSummary.hasPhysique) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<FileBarChart2 className="w-7 h-7" />}
          title="No Report Data Available Yet"
          description="Complete at least one Facial Scan or Upper-Body Physique Scan in the Scan Centre to generate your complete report, PDF download, and shareable result card."
          actionLabel="Go to Scan Centre"
          actionHref="/scan"
          accentBg="bg-[#F3E8FD] text-[#8E24AA]"
        />
      </div>
    );
  }

  const handleDownloadPdf = () => {
    exportReportAsPDF({
      profile,
      facialScan: latestFacialScan,
      physiqueScan: latestPhysiqueScan,
      summary: overallSummary,
      insights,
    });
  };

  const handleDownloadCard = () => {
    if (!shareCardUrl) return;
    const a = document.createElement("a");
    a.href = shareCardUrl;
    a.download = `chadcheck-${cardFormat}-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  const handleNativeShare = async () => {
    if (!shareCardUrl) return;
    setShareStatus(null);
    try {
      const res = await fetch(shareCardUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `chadcheck-${cardFormat}-${new Date().toISOString().slice(0, 10)}.png`,
        { type: "image/png" }
      );
      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: "My ChadCheck Rating",
          text: `My ChadCheck score: ${overallSummary.overallScore.toFixed(2)}/100 (${overallSummary.tier})`,
          files: [file],
        });
        return;
      }
      handleDownloadCard();
      setShareStatus("Saved PNG (native share is available on mobile)");
      setTimeout(() => setShareStatus(null), 3000);
    } catch {
      // User dismissed share sheet or fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <CategoryPill category="overall" label="Complete Aesthetic Report" />
          <h1 className="text-2xl font-bold tracking-tight text-[#202124] mt-1.5">
            {profile?.displayName
              ? `${profile.displayName}'s Aesthetic & Physique Report`
              : "Aesthetic & Physique Report"}
          </h1>
          <p className="text-xs text-[#70757A] mt-0.5">
            {new Date().toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Export PDF Report
          </button>
          <button
            type="button"
            onClick={handleDownloadCard}
            disabled={!shareCardUrl}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#8E24AA] hover:bg-[#7B1FA2] text-white text-xs sm:text-sm font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <ImageIcon className="w-4 h-4" />
            Download Share Card (PNG)
          </button>
        </div>
      </div>

      {/* Top Grid: Summary + Shareable Result Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Executive Summary & Breakdown */}
        <div className="lg:col-span-7 space-y-6">
          <section className="fit-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <LiquidRatingOrb
                score={overallSummary.overallScore}
                potentialScore={overallSummary.potentialScore}
                hasData={overallSummary.hasFacial || overallSummary.hasPhysique}
                tierLabel={overallSummary.tier}
                potentialTierLabel={overallSummary.potentialTier}
                theme="full"
                size={204}
              />
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-sm font-bold"
                    style={{
                      backgroundColor:
                        overallSummary.segments[overallSummary.tierIndex]?.softBg,
                      color: overallSummary.tierColor,
                    }}
                  >
                    Now: {overallSummary.tier} ({overallSummary.overallScore.toFixed(2)}/100)
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-bold tabular-nums">
                    Potential: {overallSummary.potentialTier} ({overallSummary.potentialScore.toFixed(2)}/100 · +{overallSummary.potentialGain.toFixed(2)})
                  </div>
                </div>
                <p className="text-sm text-[#3C4043] leading-relaxed text-justify">
                  {overallSummary.tierDescription}
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E8EAED]">
                    <span className="text-[#70757A] block">Reference Height</span>
                    <strong className="text-[#202124]">
                      {profile?.heightCm ? `${profile.heightCm} cm (Manual)` : "Not set"}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E8EAED]">
                    <span className="text-[#70757A] block">Scan History</span>
                    <strong className="text-[#202124]">
                      {facialScans.length} Facial · {physiqueScans.length} Physique
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F1F3F4]">
              <TierScale summary={overallSummary} compact />
            </div>

            {overallSummary.potentialDrivers.length > 0 && (
              <div className="rounded-2xl bg-[#F3FBF6] border border-[#CEEAD6] p-4 space-y-2.5">
                <div className="text-xs font-bold text-[#137333]">
                  Mathematical Potential Drivers (+{overallSummary.potentialGain.toFixed(2)} pts upside → {overallSummary.potentialScore.toFixed(2)} / 100)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {overallSummary.potentialDrivers.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl bg-white border border-[#E8EAED] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-[#202124] truncate">
                        {d.label}
                      </span>
                      <span className="font-bold text-[#137333] tabular-nums shrink-0">
                        +{d.estimatedGainPts.toFixed(2)} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Recommendations & Insights */}
          <section className="fit-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#202124]">
                  Action Plan
                </h2>
                {isAdmin && (
                  <p className="text-xs text-[#70757A]">
                    {insights.source === "ollama"
                      ? `Ollama (${insights.modelName})`
                      : "Deterministic"}
                  </p>
                )}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={refreshingInsights}
                  onClick={refreshInsights}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F3F4] text-xs font-semibold text-[#3C4043] hover:bg-[#E8EAED] cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingInsights ? "animate-spin" : ""}`}
                  />
                  Regenerate
                </button>
              )}
            </div>

            <p className="text-sm text-[#3C4043] leading-relaxed bg-[#F8FAFC] p-4 rounded-2xl border border-[#E8EAED] text-justify">
              {insights.summary}
            </p>

            {insights.progressSummary && (
              <div className="p-3.5 rounded-2xl bg-[#E8F0FE]/70 text-xs font-medium text-[#1967D2] text-justify">
                <strong>Comparison vs Previous Scan:</strong> {insights.progressSummary}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E8E3E]">
                  Strengths
                </h3>
                <ul className="space-y-1.5">
                  {insights.positiveObservations.map((t, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#3C4043] text-justify">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#34A853] shrink-0 mt-0.5" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                  Grooming & Physique Plan
                </h3>
                <ul className="space-y-1.5">
                  {[
                    ...insights.groomingAndStyleTips.slice(0, 2),
                    ...insights.physiqueAndPosturePlan.slice(0, 2),
                  ].map((t, i) => (
                    <li key={i} className="text-xs text-[#5F6368] leading-relaxed text-justify">
                      • {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Live Shareable PNG Card Preview */}
        <section className="lg:col-span-5 fit-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Shareable Result Card
              </h2>
              <p className="text-xs text-[#70757A]">
                Privacy-safe summary card (zero face/body photos)
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex p-0.5 rounded-pill bg-paper border border-rule text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setCardFormat("portrait")}
                  className={`px-2.5 py-1 rounded-pill transition-colors cursor-pointer ${
                    cardFormat === "portrait"
                      ? "bg-accent text-accent-ink"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  4:5 Post
                </button>
                <button
                  type="button"
                  onClick={() => setCardFormat("story")}
                  className={`px-2.5 py-1 rounded-pill transition-colors cursor-pointer ${
                    cardFormat === "story"
                      ? "bg-accent text-accent-ink"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  9:16 Story
                </button>
              </div>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-accent text-accent-ink text-xs font-medium hover:bg-[var(--heat-4)] transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
              <button
                type="button"
                onClick={handleDownloadCard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-paper-3 border border-rule text-ink text-xs font-medium hover:bg-paper transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
          </div>
          {shareStatus && (
            <p className="text-[11px] text-muted">{shareStatus}</p>
          )}

          {shareCardUrl ? (
            <div className="rounded-2xl overflow-hidden border border-[#E8EAED] bg-[#F8FAFC] shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shareCardUrl}
                alt="ChadCheck Shareable Aesthetic Result Card"
                className="w-full h-auto block"
              />
            </div>
          ) : (
            <div className="aspect-[4/5] rounded-2xl bg-[#F8FAFC] flex items-center justify-center text-xs text-[#70757A]">
              Rendering card preview...
            </div>
          )}
        </section>
      </div>

      {/* Structured Full Metrics Tables */}
      {latestFacialScan && (
        <section className="fit-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#202124]">
              Facial Analysis Breakdown ({latestFacialScan.anglesCaptured.length}/7 angles)
            </h2>
            <CategoryPill category="facial" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E8EAED] text-[#70757A]">
                  <th className="py-2 pr-3 font-semibold">Metric</th>
                  <th className="py-2 px-3 font-semibold">Measured</th>
                  <th className="py-2 px-3 font-semibold">Reference</th>
                  <th className="py-2 px-3 font-semibold">Source</th>
                  <th className="py-2 pl-3 font-semibold text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F4]">
                {latestFacialScan.metrics.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#202124]">{m.label}</td>
                    <td className="py-2.5 px-3 font-bold text-[#1A73E8]">{m.displayValue}</td>
                    <td className="py-2.5 px-3 text-[#5F6368]">{m.referenceRange}</td>
                    <td className="py-2.5 px-3">
                      <SourceBadge source={m.source} />
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <ConfidenceBadge level={m.confidence} score={m.confidenceScore} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {latestPhysiqueScan && (
        <section className="fit-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#202124]">
              Physique, Posture & Height-Normalized Breakdown
            </h2>
            <div className="flex items-center gap-1.5">
              <CategoryPill category="physique" />
              <CategoryPill category="posture" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E8EAED] text-[#70757A]">
                  <th className="py-2 pr-3 font-semibold">Metric</th>
                  <th className="py-2 px-3 font-semibold">Value</th>
                  <th className="py-2 px-3 font-semibold">Reference</th>
                  <th className="py-2 px-3 font-semibold">Source</th>
                  <th className="py-2 pl-3 font-semibold text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F4]">
                {[
                  ...latestPhysiqueScan.metrics,
                  ...latestPhysiqueScan.postureMetrics,
                  ...latestPhysiqueScan.heightNormalizedMetrics,
                ].map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#202124]">{m.label}</td>
                    <td className="py-2.5 px-3 font-bold text-[#1E8E3E]">{m.displayValue}</td>
                    <td className="py-2.5 px-3 text-[#5F6368]">{m.referenceRange}</td>
                    <td className="py-2.5 px-3">
                      <SourceBadge source={m.source} />
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <ConfidenceBadge level={m.confidence} score={m.confidenceScore} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Footer */}
      {isAdmin && (
        <div className="flex items-center gap-2 text-xs text-[#70757A] px-2">
          <ShieldCheck className="w-4 h-4 text-[#34A853] shrink-0" />
          <span>Admin mode active.</span>
        </div>
      )}
    </div>
  );
}
