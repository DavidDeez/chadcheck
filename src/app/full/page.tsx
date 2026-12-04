"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Camera,
  FileBarChart2,
  Layers,
  RotateCcw,
  ScanFace,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { LiquidRatingOrb } from "@/components/ui/LiquidRatingOrb";
import { TierScale } from "@/components/ui/TierScale";
import { CategoryPill } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { classifyTier, round2 } from "@/lib/scoring/engine";

export default function FullRatingPage() {
  const {
    overallSummary,
    facialOnlySummary,
    physiqueOnlySummary,
    latestFacialScan,
    latestPhysiqueScan,
    settings,
  } = useApp();

  // Interactive "What-If" functional simulator offsets (delta added to measured sub-scores)
  const [simOffsets, setSimOffsets] = useState<{
    posture: number;
    groomingPresentation: number;
    physiquePresentation: number;
    vTaper: number;
    facialAesthetics: number;
  }>({
    posture: 0,
    groomingPresentation: 0,
    physiquePresentation: 0,
    vTaper: 0,
    facialAesthetics: 0,
  });

  const hasSimChanges = Object.values(simOffsets).some((v) => v > 0);

  // Compute live simulated score when user drags the functional sliders
  const simulated = useMemo(() => {
    const w = settings.rubric.weights;
    const b = overallSummary.breakdown;
    const items: { score: number; weight: number }[] = [];

    if (b.facialAesthetics !== null) {
      items.push(
        {
          score: Math.min(99.5, b.facialAesthetics + simOffsets.facialAesthetics),
          weight: w.facialAesthetics,
        },
        {
          score: b.facialHarmony ?? b.facialAesthetics,
          weight: w.facialHarmony,
        },
        {
          score: b.facialSymmetry ?? b.facialAesthetics,
          weight: w.facialSymmetry,
        },
        {
          score: Math.min(
            99.5,
            (b.groomingPresentation ?? 70) + simOffsets.groomingPresentation
          ),
          weight: w.groomingPresentation,
        }
      );
    }

    if (b.physiquePresentation !== null) {
      items.push(
        {
          score: Math.min(
            99.5,
            b.physiquePresentation + simOffsets.physiquePresentation
          ),
          weight: w.physiquePresentation,
        },
        {
          score: Math.min(99.5, (b.vTaper ?? 70) + simOffsets.vTaper),
          weight: w.vTaper,
        },
        {
          score: Math.min(99.5, (b.posture ?? 70) + simOffsets.posture),
          weight: w.posture,
        }
      );
    }

    const totalW = items.reduce((a, c) => a + c.weight, 0);
    const score =
      totalW > 0
        ? round2(items.reduce((a, c) => a + c.score * c.weight, 0) / totalW)
        : 0;
    const spec = classifyTier(score, settings.rubric.thresholds);
    return {
      score,
      tier: spec.tier,
      tierIndex: spec.index,
      color: spec.color,
      delta: round2(score - overallSummary.overallScore),
    };
  }, [overallSummary, settings.rubric, simOffsets]);

  const applyMaxPotentialPreset = () => {
    const b = overallSummary.breakdown;
    setSimOffsets({
      posture:
        b.posture !== null ? round2(Math.max(0, (97.5 - b.posture) * 0.85)) : 0,
      groomingPresentation:
        b.groomingPresentation !== null
          ? round2(Math.max(0, (96.5 - b.groomingPresentation) * 0.82))
          : 0,
      physiquePresentation:
        b.physiquePresentation !== null
          ? round2(Math.max(0, (96.0 - b.physiquePresentation) * 0.78))
          : 0,
      vTaper:
        b.vTaper !== null ? round2(Math.max(0, (96.0 - b.vTaper) * 0.75)) : 0,
      facialAesthetics:
        b.facialAesthetics !== null
          ? round2(Math.max(0, (96.0 - b.facialAesthetics) * 0.36))
          : 0,
    });
  };

  if (!overallSummary.hasFacial && !overallSummary.hasPhysique) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<Layers className="w-7 h-7" />}
          title="No Full Rating Computed Yet"
          description="Complete a Facial Scan and/or an Upper-Body Physique Scan in the Scan Centre to unlock your combined 2-decimal Full Rating, 10-segment tier placement, and interactive Potential Simulator."
          actionLabel="Open Scan Centre"
          actionHref="/scan"
          accentBg="bg-[#F3E8FD] text-[#8E24AA]"
        />
      </div>
    );
  }

  const displaySummary = hasSimChanges
    ? {
        ...overallSummary,
        overallScore: simulated.score,
        tier: simulated.tier,
        tierIndex: simulated.tierIndex,
        tierColor: simulated.color,
      }
    : overallSummary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <CategoryPill category="overall" label="Full Combined Rating (Facial + Physique)" />
          <h1 className="text-2xl font-bold tracking-tight text-[#202124] mt-1.5">
            Full Aesthetic & Physique Rating
          </h1>
          <p className="text-sm text-[#5F6368] mt-0.5">
            Unified 2-decimal composite combining facial geometry, upper-body physique, and posture alignment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/report"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F3E8FD] text-[#8E24AA] hover:bg-[#E7D0FA] text-xs font-semibold"
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            Export PDF / Card
          </Link>
          <Link
            href="/scan"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs font-semibold shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            New Scan
          </Link>
        </div>
      </div>

      {/* Hero Full Liquid Rating Card */}
      <section className="fit-card p-6 space-y-6 bg-gradient-to-br from-white via-[#FAF7FF] to-[#F4F9FF]">
        <div className="flex flex-col lg:flex-row items-center gap-8">
          <LiquidRatingOrb
            score={hasSimChanges ? simulated.score : overallSummary.overallScore}
            potentialScore={overallSummary.potentialScore}
            hasData={true}
            tierLabel={hasSimChanges ? simulated.tier : overallSummary.tier}
            potentialTierLabel={overallSummary.potentialTier}
            theme="full"
            size={236}
            interactive={!hasSimChanges}
            subtitle={hasSimChanges ? "SIMULATED / 100" : "/ 100.00"}
          />

          <div className="flex-1 w-full space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="px-4 py-1.5 rounded-full text-sm font-bold"
                style={{
                  backgroundColor:
                    overallSummary.segments[displaySummary.tierIndex]?.softBg,
                  color: displaySummary.tierColor,
                }}
              >
                {hasSimChanges ? "Simulated: " : "Current: "}
                {displaySummary.tier} ({displaySummary.overallScore.toFixed(2)}/100)
              </span>

              <span className="px-3.5 py-1.5 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-bold tabular-nums inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Potential Ceiling: {overallSummary.potentialScore.toFixed(2)} ({overallSummary.potentialTier})
              </span>

              {hasSimChanges && (
                <span className="px-3 py-1 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-xs font-bold tabular-nums">
                  +{simulated.delta.toFixed(2)} pts simulated gain
                </span>
              )}
            </div>

            <p className="text-sm text-[#5F6368] leading-relaxed text-justify">
              {overallSummary.tierDescription}
            </p>

            {(!latestFacialScan || !latestPhysiqueScan) && (
              <div className="p-3.5 rounded-2xl bg-[#FEF7E0] border border-[#FEEFC3] text-xs text-[#8D4E00] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {!latestFacialScan
                    ? "Facial scan missing — Full Rating currently reflects Physique & Posture only."
                    : "Physique scan missing — Full Rating currently reflects Facial Geometry only."}
                </span>
                <Link
                  href={
                    !latestFacialScan
                      ? "/scan?mode=facial"
                      : "/scan?mode=physique"
                  }
                  className="font-bold underline"
                >
                  Complete missing scan →
                </Link>
              </div>
            )}

            {/* Pillar Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <Link
                href="/facial"
                className="rounded-2xl bg-white border border-[#E8EAED] hover:border-[#4285F4] p-3.5 transition-colors flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] font-bold text-[#1A73E8]">
                    Facial Standalone
                  </div>
                  <div className="text-lg font-extrabold text-[#202124] tabular-nums mt-0.5">
                    {facialOnlySummary.hasFacial
                      ? facialOnlySummary.overallScore.toFixed(2)
                      : "—"}
                    <span className="text-xs font-normal text-[#70757A]">/100</span>
                  </div>
                  <div className="text-[11px] text-[#5F6368]">
                    {facialOnlySummary.hasFacial ? facialOnlySummary.tier : "Not scanned"}
                  </div>
                </div>
                <ScanFace className="w-6 h-6 text-[#4285F4]/70" />
              </Link>

              <Link
                href="/physique"
                className="rounded-2xl bg-white border border-[#E8EAED] hover:border-[#34A853] p-3.5 transition-colors flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] font-bold text-[#1E8E3E]">
                    Physique Standalone
                  </div>
                  <div className="text-lg font-extrabold text-[#202124] tabular-nums mt-0.5">
                    {physiqueOnlySummary.hasPhysique
                      ? physiqueOnlySummary.overallScore.toFixed(2)
                      : "—"}
                    <span className="text-xs font-normal text-[#70757A]">/100</span>
                  </div>
                  <div className="text-[11px] text-[#5F6368]">
                    {physiqueOnlySummary.hasPhysique
                      ? physiqueOnlySummary.tier
                      : "Not scanned"}
                  </div>
                </div>
                <Activity className="w-6 h-6 text-[#34A853]/70" />
              </Link>

              <div className="rounded-2xl bg-[#F3E8FD]/50 border border-[#E7D0FA] p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold text-[#8E24AA]">
                    Total Upside Potential
                  </div>
                  <div className="text-lg font-extrabold text-[#137333] tabular-nums mt-0.5">
                    +{overallSummary.potentialGain.toFixed(2)} pts
                  </div>
                  <div className="text-[11px] text-[#5F6368]">
                    → {overallSummary.potentialTier}
                  </div>
                </div>
                <Sparkles className="w-6 h-6 text-[#8E24AA]/70" />
              </div>
            </div>
          </div>
        </div>

        {/* 10-Segment Scale */}
        <div className="pt-5 border-t border-[#E8EAED]">
          <TierScale summary={displaySummary} />
        </div>
      </section>

      {/* Interactive Functional Potential Simulator + Side-by-Side Orbs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive What-If Potential Simulator */}
        <section className="xl:col-span-7 fit-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Interactive Potential Simulator
              </h2>
              <p className="text-xs text-[#5F6368] mt-0.5">
                Drag sliders to watch how real improvements shift your liquid Full Rating & 10-segment tier in real time.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={applyMaxPotentialPreset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6] text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Max Potential
              </button>
              {hasSimChanges && (
                <button
                  type="button"
                  onClick={() =>
                    setSimOffsets({
                      posture: 0,
                      groomingPresentation: 0,
                      physiquePresentation: 0,
                      vTaper: 0,
                      facialAesthetics: 0,
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F1F3F4] text-[#5F6368] hover:text-[#202124] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {[
              {
                key: "posture" as const,
                label: "Posture & Cervical Stack",
                base: overallSummary.breakdown.posture,
                maxAdd:
                  overallSummary.breakdown.posture !== null
                    ? Math.max(0, round2((97.5 - overallSummary.breakdown.posture) * 0.85))
                    : 0,
                color: "#F97316",
              },
              {
                key: "vTaper" as const,
                label: "V-Taper Silhouette Ratio",
                base: overallSummary.breakdown.vTaper,
                maxAdd:
                  overallSummary.breakdown.vTaper !== null
                    ? Math.max(0, round2((96.0 - overallSummary.breakdown.vTaper) * 0.75))
                    : 0,
                color: "#34A853",
              },
              {
                key: "physiquePresentation" as const,
                label: "Upper-Body Conditioning",
                base: overallSummary.breakdown.physiquePresentation,
                maxAdd:
                  overallSummary.breakdown.physiquePresentation !== null
                    ? Math.max(
                        0,
                        round2((96.0 - overallSummary.breakdown.physiquePresentation) * 0.78)
                      )
                    : 0,
                color: "#1E8E3E",
              },
              {
                key: "groomingPresentation" as const,
                label: "Grooming, Skincare & Framing",
                base: overallSummary.breakdown.groomingPresentation,
                maxAdd:
                  overallSummary.breakdown.groomingPresentation !== null
                    ? Math.max(
                        0,
                        round2((96.5 - overallSummary.breakdown.groomingPresentation) * 0.82)
                      )
                    : 0,
                color: "#8E24AA",
              },
              {
                key: "facialAesthetics" as const,
                label: "Facial Soft-Tissue Definition (Leanness & Beard/Hair)",
                base: overallSummary.breakdown.facialAesthetics,
                maxAdd:
                  overallSummary.breakdown.facialAesthetics !== null
                    ? Math.max(
                        0,
                        round2((96.0 - overallSummary.breakdown.facialAesthetics) * 0.36)
                      )
                    : 0,
                color: "#4285F4",
              },
            ]
              .filter((row) => row.base !== null)
              .map((row) => {
                const add = simOffsets[row.key];
                const cur = row.base ?? 0;
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#202124]">
                        {row.label}
                      </span>
                      <span className="tabular-nums font-bold text-[#3C4043]">
                        {cur.toFixed(2)} →{" "}
                        <span style={{ color: row.color }}>
                          {(cur + add).toFixed(2)}
                        </span>{" "}
                        {add > 0 && (
                          <span className="text-[#137333]">(+{add.toFixed(2)})</span>
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.5, row.maxAdd)}
                      step={0.1}
                      value={Math.min(add, Math.max(0.5, row.maxAdd))}
                      onChange={(e) =>
                        setSimOffsets((prev) => ({
                          ...prev,
                          [row.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: row.color }}
                    />
                  </div>
                );
              })}
          </div>
        </section>

        {/* Ranked Mathematical Drivers */}
        <section className="xl:col-span-5 fit-card p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#202124]">
              Mathematical Potential Drivers
            </h2>
            <p className="text-xs text-[#5F6368] mt-0.5">
              Exact weighted contribution of each modifiable pillar to your Full Rating.
            </p>
          </div>

          <div className="space-y-2.5">
            {overallSummary.potentialDrivers.map((drv) => (
              <div
                key={drv.id}
                className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#202124]">
                    {drv.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-extrabold tabular-nums">
                    +{drv.estimatedGainPts.toFixed(2)} pts
                  </span>
                </div>
                <div className="text-[11px] text-[#70757A] mt-0.5">
                  Modifiability elasticity: {drv.modifiabilityPct}%
                </div>
                <p className="text-xs text-[#5F6368] mt-1 leading-relaxed text-justify">
                  {drv.actionSummary}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between text-xs">
            <Link
              href="/facial"
              className="font-semibold text-[#1A73E8] hover:underline inline-flex items-center gap-1"
            >
              Facial Breakdown <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/physique"
              className="font-semibold text-[#1E8E3E] hover:underline inline-flex items-center gap-1"
            >
              Physique Breakdown <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
