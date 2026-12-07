"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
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
import { VisionReviewCard } from "@/components/ui/VisionReviewCard";
import { PlainEnglishCoachCard } from "@/components/ui/PlainEnglishCoachCard";
import { FaceShapeCard } from "@/components/ui/FaceShapeCard";
import { FACIAL_ANGLE_SPECS } from "@/lib/cv/headPose";
import { computeOverallSummary } from "@/lib/scoring/engine";

export default function FacialAnalysisPage() {
  const { facialScans, removeFacialScan, settings, isAdmin, profile } = useApp();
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
          title="No Facial Scan Yet"
          description="Complete a live scan or upload facial views to calculate your rating and proportions."
          actionLabel="Start Facial Scan"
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
            Facial Rating & Proportions
          </h1>
          <p className="text-xs text-[#70757A] mt-0.5">
            {new Date(activeScan.createdAt).toLocaleDateString()} ·{" "}
            {activeScan.anglesCaptured.length}/7 views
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
                  {new Date(s.createdAt).toLocaleDateString()} (
                  {s.scores.facialAesthetics.toFixed(2)}/100)
                </option>
              ))}
            </select>
          )}

          <Link
            href="/scan?mode=facial"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs font-semibold shadow-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            New Scan
          </Link>

          <button
            type="button"
            onClick={() => {
              if (confirm("Delete this facial scan?")) {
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

      {/* Overall Facial Rating Hero Card */}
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

          <div className="flex-1 w-full space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-sm font-bold tabular-nums">
                Facial Rating: {facialSummary.overallScore.toFixed(2)} / 100
              </span>
              <span
                className="px-3 py-1 rounded-full text-xs font-bold"
                style={{
                  backgroundColor:
                    facialSummary.segments[facialSummary.tierIndex]?.softBg,
                  color: facialSummary.tierColor,
                }}
              >
                {facialSummary.tier} ({facialSummary.tierIndex + 1}/10)
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-bold tabular-nums">
                <TrendingUp className="w-3.5 h-3.5" />
                Potential: {facialSummary.potentialScore.toFixed(2)} (
                {facialSummary.potentialTier})
              </span>
            </div>

            <p className="text-sm text-[#5F6368] leading-relaxed text-justify">
              {facialSummary.tierDescription}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EAED]">
          <TierScale summary={facialSummary} compact />
        </div>
      </section>

      {activeScan.visionReview && (
        <VisionReviewCard review={activeScan.visionReview} accent="facial" />
      )}

      {/* Category Rings Overview */}
      <section className="fit-card p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 place-items-center">
          {[
            {
              label: "Aesthetics",
              val: activeScan.scores.facialAesthetics,
              color: "var(--color-accent)",
              track: "var(--color-paper-3)",
            },
            {
              label: "Harmony",
              val: activeScan.scores.facialHarmony,
              color: "var(--heat-4)",
              track: "var(--color-paper-3)",
            },
            {
              label: "Symmetry",
              val: activeScan.scores.facialSymmetry,
              color: "var(--color-success)",
              track: "var(--color-paper-3)",
            },
            {
              label: "Presentation",
              val: activeScan.scores.groomingPresentation,
              color: "var(--heat-5)",
              track: "var(--color-paper-3)",
            },
          ].map((ring) => (
            <div key={ring.label} className="flex flex-col items-center text-center">
              <ProgressRing
                value={ring.val}
                size={112}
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

        {/* Captured Views Strip */}
        <div className="mt-6 pt-5 border-t border-[#F1F3F4]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="text-xs font-bold text-[#202124]">
              Captured Views ({activeScan.anglesCaptured.length}/7)
            </div>
            {isAdmin && (
              <div className="flex items-center gap-3 text-[11px] text-[#70757A]">
                <span>Quality: {activeScan.averageQuality}/100</span>
                <span>Light: {activeScan.averageLighting} lum</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {FACIAL_ANGLE_SPECS.map((spec) => {
              const detail = activeScan.angleDetails[spec.id];
              return (
                <div
                  key={spec.id}
                  className={`rounded-2xl p-2 border text-center ${
                    detail
                      ? "bg-[#E6F4EA]/50 border-[#CEEAD6]"
                      : "bg-[#F8FAFC] border-[#E8EAED] opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-xs font-semibold text-[#202124]">
                    {detail && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#34A853]" />
                    )}
                    <span>{spec.shortLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Plain-English Summary + Copyable AI Coach Super-Prompt */}
      <PlainEnglishCoachCard
        mode="facial"
        facialScan={activeScan}
        summary={facialSummary}
        gender={profile?.gender}
        heightCm={profile?.heightCm}
      />

      {/* Face Shape Classifier + Tailored Style Guide */}
      <FaceShapeCard scan={activeScan} gender={profile?.gender} />

      {isAdmin && (
        <div className="flex items-start gap-3 p-4 rounded-well bg-paper-2 border border-rule text-xs text-[var(--heat-5)] text-justify">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Admin View: Showing full source tags, confidence scores, and landmark
            reference methodologies.
          </span>
        </div>
      )}

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {activeScan.metrics.map((metric) => (
          <MetricCard
            key={metric.id}
            metric={metric}
            defaultShowMethod={isAdmin && settings.privacy.showMethodologyByDefault}
          />
        ))}
      </section>
    </div>
  );
}
