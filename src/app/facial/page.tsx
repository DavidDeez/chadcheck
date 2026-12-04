"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Cpu,
  Info,
  ScanFace,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { LiquidRatingOrb } from "@/components/ui/LiquidRatingOrb";
import { TierScale } from "@/components/ui/TierScale";
import { MetricCard } from "@/components/ui/MetricCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { CategoryPill } from "@/components/ui/Badge";
import { FACIAL_ANGLE_SPECS } from "@/lib/cv/headPose";
import { computeOverallSummary } from "@/lib/scoring/engine";

export default function FacialAnalysisPage() {
  const { facialScans, removeFacialScan, settings } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeScan =
    facialScans.find((s) => s.id === selectedId) ?? facialScans[0] ?? null;

  const facialSummary = useMemo(
    () => computeOverallSummary(activeScan, null, settings.rubric),
    [activeScan, settings.rubric]
  );

  if (!activeScan) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<ScanFace className="w-7 h-7" />}
          title="No Facial Analysis Yet"
          description="Perform a guided 7-angle facial scan using MediaPipe Face Landmarker to calculate facial symmetry, facial thirds, fWHR, jaw-to-cheek proportions, and profile geometry locally in your browser."
          actionLabel="Start Guided Facial Scan"
          actionHref="/scan?mode=facial"
          accentBg="bg-[#E8F0FE] text-[#4285F4]"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <CategoryPill category="facial" label="Facial Analysis" />
          <h1 className="text-2xl font-bold tracking-tight text-[#202124] mt-1.5">
            Deterministic Facial Geometry
          </h1>
          <p className="text-sm text-[#5F6368] mt-0.5">
            Extracted from 478 MediaPipe Face Landmarks ·{" "}
            {new Date(activeScan.createdAt).toLocaleString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {facialScans.length > 1 && (
            <select
              value={activeScan.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-full border border-[#DADCE0] bg-white px-4 py-2 text-xs font-semibold text-[#202124] focus:outline-none focus:border-[#4285F4]"
            >
              {facialScans.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx === 0 ? "Latest: " : ""}
                  {new Date(s.createdAt).toLocaleDateString()} ({s.scores.facialAesthetics.toFixed(2)}/100)
                </option>
              ))}
            </select>
          )}

          <Link
            href="/scan?mode=facial"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs font-semibold shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            New Facial Scan
          </Link>

          <button
            type="button"
            onClick={() => {
              if (confirm("Delete this facial scan from local storage?")) {
                removeFacialScan(activeScan.id);
                setSelectedId(null);
              }
            }}
            className="p-2 rounded-full border border-[#E8EAED] bg-white text-[#70757A] hover:text-[#EA4335] hover:border-[#FAD2CF] cursor-pointer"
            title="Delete scan"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Overall Facial Rating Hero Card (On Top of Charts) */}
      <section className="fit-card p-6 space-y-5 bg-gradient-to-br from-white via-[#F6FAFF] to-[#EEF4FF]">
        <div className="flex flex-col md:flex-row items-center gap-7">
          <LiquidRatingOrb
            score={facialSummary.overallScore}
            potentialScore={facialSummary.potentialScore}
            hasData={true}
            tierLabel={facialSummary.tier}
            potentialTierLabel={facialSummary.potentialTier}
            theme="facial"
            size={212}
          />

          <div className="flex-1 w-full space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-sm font-bold tabular-nums">
                Overall Facial Rating: {facialSummary.overallScore.toFixed(2)} / 100
              </span>
              <span
                className="px-3 py-1 rounded-full text-xs font-bold"
                style={{
                  backgroundColor:
                    facialSummary.segments[facialSummary.tierIndex]?.softBg,
                  color: facialSummary.tierColor,
                }}
              >
                {facialSummary.tier} (Seg {facialSummary.tierIndex + 1}/10)
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-bold tabular-nums">
                <TrendingUp className="w-3.5 h-3.5" />
                Potential: {facialSummary.potentialScore.toFixed(2)} ({facialSummary.potentialTier})
              </span>
            </div>

            <p className="text-sm text-[#5F6368] leading-relaxed text-justify">
              {facialSummary.tierDescription} Click the liquid orb or toggle pill to preview your mathematically projected facial ceiling (+{facialSummary.potentialGain.toFixed(2)} pts via framing, grooming, and soft-tissue definition).
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EAED]">
          <TierScale summary={facialSummary} compact />
        </div>
      </section>

      {/* Category Rings Overview */}
      <section className="fit-card p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 place-items-center">
          {[
            {
              label: "Facial Aesthetics",
              val: activeScan.scores.facialAesthetics,
              color: "#4285F4",
              track: "#E8F0FE",
            },
            {
              label: "Facial Harmony",
              val: activeScan.scores.facialHarmony,
              color: "#1A73E8",
              track: "#E8F0FE",
            },
            {
              label: "Facial Symmetry",
              val: activeScan.scores.facialSymmetry,
              color: "#34A853",
              track: "#E6F4EA",
            },
            {
              label: "Presentation & Capture",
              val: activeScan.scores.groomingPresentation,
              color: "#8E24AA",
              track: "#F3E8FD",
            },
          ].map((ring) => (
            <div key={ring.label} className="flex flex-col items-center text-center">
              <ProgressRing
                value={ring.val}
                size={116}
                strokeWidth={9}
                color={ring.color}
                trackColor={ring.track}
                label={ring.val.toFixed(2)}
                sublabel="/ 100"
              />
              <span className="text-xs font-bold text-[#202124] mt-3">
                {ring.label}
              </span>
            </div>
          ))}
        </div>

        {/* Multi-angle Capture Completeness Strip */}
        <div className="mt-6 pt-5 border-t border-[#F1F3F4]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="text-xs font-bold text-[#202124]">
              Multi-Angle Capture Coverage ({activeScan.anglesCaptured.length}/7 ·{" "}
              {activeScan.completenessPct}%)
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#70757A]">
              <span>Avg Quality: {activeScan.averageQuality}/100</span>
              <span>Lighting: {activeScan.averageLighting} lum</span>
              <span className="inline-flex items-center gap-1">
                <Cpu className="w-3 h-3" /> {activeScan.delegateUsed}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {FACIAL_ANGLE_SPECS.map((spec) => {
              const detail = activeScan.angleDetails[spec.id];
              return (
                <div
                  key={spec.id}
                  className={`rounded-2xl p-2.5 border text-center ${
                    detail
                      ? "bg-[#E6F4EA]/50 border-[#CEEAD6]"
                      : "bg-[#F8FAFC] border-[#E8EAED] opacity-65"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-xs font-semibold text-[#202124]">
                    {detail && <CheckCircle2 className="w-3.5 h-3.5 text-[#34A853]" />}
                    <span>{spec.shortLabel}</span>
                  </div>
                  <div className="text-[10px] text-[#70757A] mt-0.5">
                    {detail
                      ? `Q ${detail.bestFrameQuality.overallQuality} · Yaw ${detail.headPose.yaw.toFixed(0)}°`
                      : "Not captured"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Subjective Disclaimer */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#E8F0FE]/60 border border-[#D2E3FC] text-xs text-[#1967D2] text-justify">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Scientific Grounding & Transparency:</strong> Facial ratios below
          are computed deterministically from MediaPipe facial landmarks. Normalized
          index scores reflect a configurable, subjective aesthetic rubric for
          entertainment and grooming guidance — facial attractiveness is never an
          objective scientific measure.
        </span>
      </div>

      {/* Complete 13-Metric Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {activeScan.metrics.map((metric) => (
          <MetricCard
            key={metric.id}
            metric={metric}
            defaultShowMethod={settings.privacy.showMethodologyByDefault}
          />
        ))}
      </section>
    </div>
  );
}
