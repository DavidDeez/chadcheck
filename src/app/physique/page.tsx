"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  Camera,
  CheckCircle2,
  Cpu,
  Ruler,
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
import { computeOverallSummary } from "@/lib/scoring/engine";

export default function PhysiqueAnalysisPage() {
  const { physiqueScans, removePhysiqueScan, settings } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeScan =
    physiqueScans.find((s) => s.id === selectedId) ?? physiqueScans[0] ?? null;

  const physiqueSummary = useMemo(
    () => computeOverallSummary(null, activeScan, settings.rubric),
    [activeScan, settings.rubric]
  );

  if (!activeScan) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<Activity className="w-7 h-7" />}
          title="No Upper-Body Physique Scan Yet"
          description="Perform a guided 3-angle upper-body scan (Front, Side, Back) using MediaPipe Pose Landmarker to evaluate V-taper visual proportions, shoulder symmetry, posture alignment, and height-normalized body ratios."
          actionLabel="Start Physique & Posture Scan"
          actionHref="/scan?mode=physique"
          accentBg="bg-[#E6F4EA] text-[#34A853]"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CategoryPill category="physique" label="Physique Analysis" />
            <CategoryPill category="posture" label="Posture" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202124] mt-1.5">
            Upper-Body Proportions & Posture
          </h1>
          <p className="text-sm text-[#5F6368] mt-0.5">
            Anchored to user-entered height ({activeScan.heightCmAtScan} cm) ·{" "}
            {new Date(activeScan.createdAt).toLocaleString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {physiqueScans.length > 1 && (
            <select
              value={activeScan.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-full border border-[#DADCE0] bg-white px-4 py-2 text-xs font-semibold text-[#202124] focus:outline-none focus:border-[#34A853]"
            >
              {physiqueScans.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx === 0 ? "Latest: " : ""}
                  {new Date(s.createdAt).toLocaleDateString()} ({s.scores.physiquePresentation.toFixed(2)}/100)
                </option>
              ))}
            </select>
          )}

          <Link
            href="/scan?mode=physique"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-xs font-semibold shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            New Physique Scan
          </Link>

          <button
            type="button"
            onClick={() => {
              if (confirm("Delete this physique scan from local storage?")) {
                removePhysiqueScan(activeScan.id);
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

      {/* Overall Physique & Posture Rating Hero Card (On Top of Charts) */}
      <section className="fit-card p-6 space-y-5 bg-gradient-to-br from-white via-[#F4FBF6] to-[#E9F7EE]">
        <div className="flex flex-col md:flex-row items-center gap-7">
          <LiquidRatingOrb
            score={physiqueSummary.overallScore}
            potentialScore={physiqueSummary.potentialScore}
            hasData={true}
            tierLabel={physiqueSummary.tier}
            potentialTierLabel={physiqueSummary.potentialTier}
            theme="physique"
            size={212}
          />

          <div className="flex-1 w-full space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-full bg-[#E6F4EA] text-[#137333] text-sm font-bold tabular-nums">
                Overall Physique Rating: {physiqueSummary.overallScore.toFixed(2)} / 100
              </span>
              <span
                className="px-3 py-1 rounded-full text-xs font-bold"
                style={{
                  backgroundColor:
                    physiqueSummary.segments[physiqueSummary.tierIndex]?.softBg,
                  color: physiqueSummary.tierColor,
                }}
              >
                {physiqueSummary.tier} (Seg {physiqueSummary.tierIndex + 1}/10)
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-xs font-bold tabular-nums">
                <TrendingUp className="w-3.5 h-3.5" />
                Potential: {physiqueSummary.potentialScore.toFixed(2)} ({physiqueSummary.potentialTier})
              </span>
            </div>

            <p className="text-sm text-[#5F6368] leading-relaxed text-justify">
              {physiqueSummary.tierDescription} Upper-body conditioning, V-taper development, and cervical posture carry high modifiability (+{physiqueSummary.potentialGain.toFixed(2)} pts realistic upside). Click the liquid orb to preview your potential ceiling.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EAED]">
          <TierScale summary={physiqueSummary} compact />
        </div>
      </section>

      {/* Category Rings Overview */}
      <section className="fit-card p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 place-items-center">
          {[
            {
              label: "Physique Presentation",
              val: activeScan.scores.physiquePresentation,
              color: "#34A853",
              track: "#E6F4EA",
            },
            {
              label: "V-Taper Visual Index",
              val: activeScan.scores.vTaper,
              color: "#1E8E3E",
              track: "#E6F4EA",
            },
            {
              label: "Posture Alignment",
              val: activeScan.scores.posture,
              color: "#F97316",
              track: "#FEF3E6",
            },
            {
              label: "Upper-Body Symmetry",
              val: activeScan.scores.upperBodySymmetry,
              color: "#4285F4",
              track: "#E8F0FE",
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

        <div className="mt-6 pt-4 border-t border-[#F1F3F4] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["front", "side", "back"] as const).map((pose) => {
              const captured = Boolean(activeScan.angleDetails[pose]);
              return (
                <span
                  key={pose}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                    captured
                      ? "bg-[#E6F4EA] text-[#137333]"
                      : "bg-[#F1F3F4] text-[#70757A]"
                  }`}
                >
                  {captured && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {pose} view
                </span>
              );
            })}
          </div>
          <div className="flex items-center gap-3 text-xs text-[#70757A]">
            <span>Quality: {activeScan.averageQuality}/100</span>
            <span>Lighting: {activeScan.averageLighting} lum</span>
            <span className="inline-flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5" /> {activeScan.delegateUsed}
            </span>
          </div>
        </div>
      </section>

      {/* Explicit Visual-Estimate vs Physical Measurement Disclaimer */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#FEF7E0]/80 border border-[#FEEFC3] text-xs text-[#8D4E00] text-justify">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Visual Estimates vs Physical Measurements:</strong> Camera-derived
          shoulder, torso, and V-taper metrics are visual skeletal proportion estimates
          only. ChadCheck does <strong>not</strong> measure muscle mass, body-fat
          percentage, or exact tape circumferences from webcam footage. Enter manual
          tape measurements in{" "}
          <Link href="/profile" className="underline font-semibold">
            My Profile
          </Link>{" "}
          for exact physical ratios.
        </span>
      </div>

      {/* Upper-Body Visual Proportions */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#202124]">
          Upper-Body Visual Proportions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeScan.metrics.map((metric) => (
            <MetricCard
              key={metric.id}
              metric={metric}
              defaultShowMethod={settings.privacy.showMethodologyByDefault}
            />
          ))}
        </div>
      </section>

      {/* Posture & Alignment */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-[#202124]">
            Posture & Alignment Analysis
          </h2>
          <CategoryPill category="posture" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activeScan.postureMetrics.map((metric) => (
            <MetricCard
              key={metric.id}
              metric={metric}
              defaultShowMethod={settings.privacy.showMethodologyByDefault}
            />
          ))}
        </div>
      </section>

      {/* Height-Normalized Body Proportion Engine */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ruler className="w-5 h-5 text-[#34A853]" />
            <h2 className="text-lg font-bold text-[#202124]">
              Height-Normalized Body Proportions
            </h2>
          </div>
          <Link
            href="/profile"
            className="text-xs font-semibold text-[#1A73E8] hover:underline"
          >
            Add manual tape measurements →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeScan.heightNormalizedMetrics.map((metric) => (
            <MetricCard
              key={metric.id}
              metric={metric}
              defaultShowMethod={settings.privacy.showMethodologyByDefault}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
