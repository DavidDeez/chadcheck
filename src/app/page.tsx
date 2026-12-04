"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileBarChart2,
  Lightbulb,
  RefreshCw,
  ScanFace,
  Sparkles,
  TrendingUp,
  User,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/context/AppContext";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { LiquidRatingOrb } from "@/components/ui/LiquidRatingOrb";
import { CategoryPill } from "@/components/ui/Badge";
import { TierScale } from "@/components/ui/TierScale";
import { computeOverallSummary, computeProfileCompletion, round2 } from "@/lib/scoring/engine";

function formatRelativeDate(iso: string | null): string {
  if (!iso) return "No scans yet";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function DashboardPage() {
  const {
    hydrated,
    profile,
    facialScans,
    physiqueScans,
    latestFacialScan,
    latestPhysiqueScan,
    overallSummary,
    facialOnlySummary,
    physiqueOnlySummary,
    insights,
    refreshInsights,
    refreshingInsights,
    settings,
    setOnboardingOpen,
  } = useApp();

  const completionPct = useMemo(
    () => computeProfileCompletion(profile),
    [profile]
  );

  // Determine most recent scan timestamp
  const lastScanIso = useMemo(() => {
    const dates = [
      latestFacialScan?.createdAt,
      latestPhysiqueScan?.createdAt,
    ].filter(Boolean) as string[];
    if (dates.length === 0) return null;
    return dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  }, [latestFacialScan, latestPhysiqueScan]);

  // Delta vs previous personal scan
  const previousDelta = useMemo(() => {
    const prevFacial = facialScans[1] ?? (facialScans.length === 1 && physiqueScans.length > 1 ? facialScans[0] : null);
    const prevPhysique = physiqueScans[1] ?? (physiqueScans.length === 1 && facialScans.length > 1 ? physiqueScans[0] : null);
    if (!prevFacial && !prevPhysique) return null;
    if (facialScans.length < 2 && physiqueScans.length < 2) return null;
    const prevSummary = computeOverallSummary(
      prevFacial,
      prevPhysique,
      settings.rubric
    );
    return round2(overallSummary.overallScore - prevSummary.overallScore);
  }, [facialScans, physiqueScans, settings.rubric, overallSummary.overallScore]);

  // Combined historical trend data for Recharts
  const chartData = useMemo(() => {
    const points: {
      ts: number;
      date: string;
      facial?: number;
      physique?: number;
      posture?: number;
    }[] = [];

    for (const f of [...facialScans].reverse()) {
      points.push({
        ts: new Date(f.createdAt).getTime(),
        date: new Date(f.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        facial: f.scores.facialAesthetics,
      });
    }
    for (const p of [...physiqueScans].reverse()) {
      points.push({
        ts: new Date(p.createdAt).getTime(),
        date: new Date(p.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        physique: p.scores.physiquePresentation,
        posture: p.scores.posture,
      });
    }
    return points.sort((a, b) => a.ts - b.ts).slice(-12);
  }, [facialScans, physiqueScans]);

  if (!hydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-3xl bg-white border border-[#E8EAED]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 rounded-3xl bg-white border border-[#E8EAED]" />
          <div className="lg:col-span-4 h-80 rounded-3xl bg-white border border-[#E8EAED]" />
        </div>
      </div>
    );
  }

  const greetingName = profile?.displayName || "there";

  return (
    <div className="space-y-6">
      {/* A. Welcome Header Banner */}
      <section className="fit-card p-5 sm:p-6 bg-gradient-to-r from-white via-[#F8FBFF] to-[#F3FBF6]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1A73E8] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personal Aesthetic & Physique Dashboard</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
              Welcome back, {greetingName}
            </h1>
            <p className="text-sm text-[#5F6368] mt-1">
              Last scan:{" "}
              <span className="font-semibold text-[#202124]">
                {formatRelativeDate(lastScanIso)}
              </span>
              {profile?.heightCm ? (
                <>
                  {" · "}Reference height:{" "}
                  <span className="font-semibold text-[#202124]">
                    {profile.heightCm} cm
                  </span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-[#E8EAED]">
              <ProgressRing
                value={completionPct}
                size={46}
                strokeWidth={5}
                color="#34A853"
                trackColor="#E6F4EA"
                centerContent={
                  <span className="text-[11px] font-bold text-[#202124]">
                    {completionPct}%
                  </span>
                }
              />
              <div>
                <div className="text-xs font-bold text-[#202124]">Profile</div>
                <button
                  type="button"
                  onClick={() => setOnboardingOpen(true)}
                  className="text-[11px] font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                >
                  {completionPct < 100 ? "Complete details" : "Edit baseline"}
                </button>
              </div>
            </div>

            <Link
              href="/scan"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm transition-colors shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>New Scan</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Desktop 2-Column Layout (Main Content + Right-Side Insight Panel) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left / Main Dashboard Column */}
        <div className="xl:col-span-8 space-y-6">
          {/* B. Full Rating (Facial + Physique Combined) Hero Liquid Card */}
          <section className="fit-card p-6 space-y-6 bg-gradient-to-br from-white via-[#FAF7FF] to-[#F4F9FF]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CategoryPill category="overall" label="Full Rating · Facial + Physique Combined" />
                <h2 className="text-lg font-bold text-[#202124] mt-1.5">
                  Full Composite Rating & 10-Tier Placement
                </h2>
              </div>
              <Link
                href="/full"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E24AA] hover:underline"
              >
                Open Full Section <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-7">
              <LiquidRatingOrb
                score={overallSummary.overallScore}
                potentialScore={overallSummary.potentialScore}
                hasData={overallSummary.hasFacial || overallSummary.hasPhysique}
                tierLabel={overallSummary.tier}
                potentialTierLabel={overallSummary.potentialTier}
                theme="full"
                size={218}
              />

              <div className="flex-1 w-full space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="px-3.5 py-1.5 rounded-full text-sm font-bold"
                    style={{
                      backgroundColor:
                        overallSummary.hasFacial || overallSummary.hasPhysique
                          ? overallSummary.segments[overallSummary.tierIndex]?.softBg
                          : "#F1F3F4",
                      color:
                        overallSummary.hasFacial || overallSummary.hasPhysique
                          ? overallSummary.tierColor
                          : "#5F6368",
                    }}
                  >
                    {overallSummary.hasFacial || overallSummary.hasPhysique
                      ? `${overallSummary.tier} (${overallSummary.overallScore.toFixed(2)}/100)`
                      : "Unscanned"}
                  </span>
                  {previousDelta !== null && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums ${
                        previousDelta >= 0
                          ? "bg-[#E6F4EA] text-[#137333]"
                          : "bg-[#FCE8E6] text-[#C5221F]"
                      }`}
                    >
                      {previousDelta >= 0 ? "+" : ""}
                      {previousDelta.toFixed(2)} pts vs previous scan
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#5F6368] leading-relaxed text-justify">
                  {overallSummary.hasFacial || overallSummary.hasPhysique
                    ? overallSummary.tierDescription
                    : "Complete a guided Facial Scan or Upper-Body Physique Scan to compute your 2-decimal rating, 10-segment tier, and mathematical potential."}
                </p>

                {/* Ring Legend */}
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1A73E8]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
                      Facial
                    </div>
                    <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                      {overallSummary.facialComposite !== null
                        ? overallSummary.facialComposite.toFixed(2)
                        : "—"}
                      <span className="text-[11px] font-normal text-[#70757A]">/100</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1E8E3E]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
                      Physique
                    </div>
                    <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                      {overallSummary.physiqueComposite !== null
                        ? overallSummary.physiqueComposite.toFixed(2)
                        : "—"}
                      <span className="text-[11px] font-normal text-[#70757A]">/100</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D95D0B]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                      Posture
                    </div>
                    <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                      {overallSummary.postureComposite !== null
                        ? overallSummary.postureComposite.toFixed(2)
                        : "—"}
                      <span className="text-[11px] font-normal text-[#70757A]">/100</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 10-Segment Tier Scale */}
            <div className="pt-5 border-t border-[#F1F3F4]">
              <TierScale summary={overallSummary} />
            </div>

            {/* Mathematical Potential Projection ("What You Can Become") */}
            {(overallSummary.hasFacial || overallSummary.hasPhysique) && (
              <div className="rounded-2xl bg-gradient-to-r from-[#F3FBF6] via-[#F8FBFF] to-[#FAF5FF] border border-[#DCEFE2] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#137333]">
                      <TrendingUp className="w-4 h-4" />
                      Mathematical Potential Projection (What You Can Become)
                    </div>
                    <p className="text-xs text-[#5F6368] mt-0.5 text-justify">
                      Calculated by modeling realistic non-surgical modifiability across posture, V-taper physique, grooming, and soft-tissue framing.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="px-3.5 py-1.5 rounded-2xl bg-white border border-[#CEEAD6] text-right">
                      <div className="text-[10px] font-semibold uppercase text-[#70757A]">
                        Potential Ceiling
                      </div>
                      <div className="text-base font-extrabold text-[#137333] tabular-nums">
                        {overallSummary.potentialScore.toFixed(2)} / 100
                      </div>
                    </div>
                    <div className="px-3.5 py-1.5 rounded-2xl bg-[#34A853] text-white text-right">
                      <div className="text-[10px] font-semibold uppercase opacity-90">
                        Target Tier
                      </div>
                      <div className="text-sm font-bold leading-tight">
                        {overallSummary.potentialTier}
                      </div>
                    </div>
                  </div>
                </div>

                {overallSummary.potentialDrivers.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {overallSummary.potentialDrivers.slice(0, 3).map((drv) => (
                      <div
                        key={drv.id}
                        className="rounded-xl bg-white/90 border border-[#E8EAED] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#202124] truncate">
                            {drv.label}
                          </span>
                          <span className="text-xs font-extrabold text-[#137333] tabular-nums shrink-0">
                            +{drv.estimatedGainPts.toFixed(2)} pts
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5F6368] mt-1 leading-snug text-justify">
                          {drv.actionSummary}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] text-[#70757A] text-justify">
              Scores and 10-segment tiers are subjective, configurable entertainment metrics —
              never clinical or scientific human classifications.
            </p>
          </section>

          {/* C & D. Separate Standalone Facial Rating Card + Separate Standalone Physique Rating Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* C. Standalone Facial Rating Card */}
            <section className="fit-card fit-card-interactive p-5 flex flex-col justify-between bg-gradient-to-b from-white to-[#F7FAFF]">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#E8F0FE] text-[#4285F4] flex items-center justify-center">
                      <ScanFace className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#202124]">
                        Facial Rating (Standalone)
                      </h3>
                      <p className="text-xs text-[#70757A]">
                        {latestFacialScan
                          ? `${latestFacialScan.anglesCaptured.length}/7 angles · ${facialOnlySummary.tier}`
                          : "No facial scan recorded"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/facial"
                    className="text-xs font-semibold text-[#1A73E8] hover:underline"
                  >
                    Open Facial
                  </Link>
                </div>

                <div className="flex flex-col items-center my-2">
                  <LiquidRatingOrb
                    score={facialOnlySummary.overallScore}
                    potentialScore={facialOnlySummary.potentialScore}
                    hasData={facialOnlySummary.hasFacial}
                    tierLabel={facialOnlySummary.tier}
                    potentialTierLabel={facialOnlySummary.potentialTier}
                    theme="facial"
                    size={168}
                  />
                </div>

                {latestFacialScan ? (
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    {[
                      {
                        label: "Facial Harmony",
                        val: `${latestFacialScan.scores.facialHarmony.toFixed(2)}/100`,
                      },
                      {
                        label: "Symmetry Est.",
                        val:
                          latestFacialScan.metrics.find(
                            (m) => m.id === "facial_symmetry"
                          )?.displayValue ?? "—",
                      },
                      {
                        label: "Facial fWHR",
                        val:
                          latestFacialScan.metrics.find((m) => m.id === "fwhr")
                            ?.displayValue ?? "—",
                      },
                      {
                        label: "Facial Potential",
                        val: `${facialOnlySummary.potentialScore.toFixed(2)}/100`,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-white border border-[#E8EAED] p-2.5"
                      >
                        <div className="text-[11px] font-medium text-[#70757A]">
                          {stat.label}
                        </div>
                        <div className="text-sm font-bold text-[#202124] mt-0.5 tabular-nums">
                          {stat.val}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] p-4 mt-3 text-center">
                    <p className="text-xs text-[#5F6368]">
                      Run a guided 7-angle scan with MediaPipe Face Landmarker to
                      unlock your standalone Facial Rating.
                    </p>
                  </div>
                )}
              </div>

              <Link
                href="/scan?mode=facial"
                className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC] text-xs font-semibold transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                {latestFacialScan ? "Re-Scan Face" : "Start Facial Scan"}
              </Link>
            </section>

            {/* D. Standalone Physique & Posture Rating Card */}
            <section className="fit-card fit-card-interactive p-5 flex flex-col justify-between bg-gradient-to-b from-white to-[#F4FBF6]">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#E6F4EA] text-[#34A853] flex items-center justify-center">
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#202124]">
                        Physique Rating (Standalone)
                      </h3>
                      <p className="text-xs text-[#70757A]">
                        {latestPhysiqueScan
                          ? `${latestPhysiqueScan.anglesCaptured.length}/3 poses · ${physiqueOnlySummary.tier}`
                          : "No physique scan recorded"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/physique"
                    className="text-xs font-semibold text-[#1E8E3E] hover:underline"
                  >
                    Open Physique
                  </Link>
                </div>

                <div className="flex flex-col items-center my-2">
                  <LiquidRatingOrb
                    score={physiqueOnlySummary.overallScore}
                    potentialScore={physiqueOnlySummary.potentialScore}
                    hasData={physiqueOnlySummary.hasPhysique}
                    tierLabel={physiqueOnlySummary.tier}
                    potentialTierLabel={physiqueOnlySummary.potentialTier}
                    theme="physique"
                    size={168}
                  />
                </div>

                {latestPhysiqueScan ? (
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    {[
                      {
                        label: "V-Taper Index",
                        val: `${latestPhysiqueScan.scores.vTaper.toFixed(2)}/100`,
                      },
                      {
                        label: "Shoulder Ratio",
                        val:
                          latestPhysiqueScan.metrics.find(
                            (m) => m.id === "shoulder_to_waist_visual"
                          )?.displayValue ?? "—",
                      },
                      {
                        label: "Posture Score",
                        val: `${latestPhysiqueScan.scores.posture.toFixed(2)}/100`,
                      },
                      {
                        label: "Physique Potential",
                        val: `${physiqueOnlySummary.potentialScore.toFixed(2)}/100`,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-white border border-[#E8EAED] p-2.5"
                      >
                        <div className="text-[11px] font-medium text-[#70757A]">
                          {stat.label}
                        </div>
                        <div className="text-sm font-bold text-[#202124] mt-0.5 tabular-nums">
                          {stat.val}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] p-4 mt-3 text-center">
                    <p className="text-xs text-[#5F6368]">
                      Run a guided 3-angle upper-body scan with MediaPipe Pose
                      Landmarker to unlock your Physique Rating.
                    </p>
                  </div>
                )}
              </div>

              <Link
                href="/scan?mode=physique"
                className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6] text-xs font-semibold transition-colors"
              >
                <Activity className="w-3.5 h-3.5" />
                {latestPhysiqueScan ? "Re-Scan Physique" : "Start Physique Scan"}
              </Link>
            </section>
          </div>

          {/* E. Progress Overview Chart */}
          <section className="fit-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#202124]">
                  Progress Overview
                </h3>
                <p className="text-xs text-[#70757A]">
                  Historical trend across locally stored scans
                </p>
              </div>
              <Link
                href="/progress"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D0B] hover:underline"
              >
                Open Progress Tracker <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {chartData.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F3F4" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "#70757A" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[30, 100]}
                      tick={{ fontSize: 11, fill: "#70757A" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "14px",
                        border: "1px solid #E8EAED",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="facial"
                      name="Facial"
                      stroke="#4285F4"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="physique"
                      name="Physique"
                      stroke="#34A853"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="posture"
                      name="Posture"
                      stroke="#F97316"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-44 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex flex-col items-center justify-center text-center p-4">
                <TrendingUp className="w-6 h-6 text-[#9AA0A6] mb-2" />
                <p className="text-xs font-medium text-[#5F6368]">
                  Complete scans over time to track changes in facial presentation,
                  V-taper, and posture.
                </p>
              </div>
            )}
          </section>

          {/* G. Quick Actions Grid */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                href: "/scan?mode=facial",
                label: "Facial Scan",
                sub: "7-angle CV",
                icon: ScanFace,
                bg: "bg-[#E8F0FE] text-[#1A73E8]",
              },
              {
                href: "/scan?mode=physique",
                label: "Physique Scan",
                sub: "3-pose CV",
                icon: Activity,
                bg: "bg-[#E6F4EA] text-[#1E8E3E]",
              },
              {
                href: "/report",
                label: "Full Report",
                sub: "PDF & Card",
                icon: FileBarChart2,
                bg: "bg-[#F3E8FD] text-[#8E24AA]",
              },
              {
                href: "/profile",
                label: "Update Profile",
                sub: "Height & Tape",
                icon: User,
                bg: "bg-[#FEF3E6] text-[#D95D0B]",
              },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.label}
                  href={act.href}
                  className="fit-card fit-card-interactive p-4 flex flex-col items-start gap-2.5"
                >
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center ${act.bg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#202124]">
                      {act.label}
                    </div>
                    <div className="text-[11px] text-[#70757A]">{act.sub}</div>
                  </div>
                </Link>
              );
            })}
          </section>
        </div>

        {/* F. Right-Side AI Insights & Recommendations Panel */}
        <aside className="xl:col-span-4 space-y-5">
          <section className="fit-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#F3E8FD] text-[#8E24AA] flex items-center justify-center shrink-0">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#202124]">
                    Local AI Insights
                  </h3>
                  <span className="text-[11px] font-medium text-[#70757A]">
                    {insights.source === "ollama"
                      ? `Local Ollama (${insights.modelName})`
                      : settings.ollama.enabled
                        ? "Deterministic Fallback (Ollama offline)"
                        : "Zero-API Deterministic Engine"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={refreshingInsights}
                onClick={refreshInsights}
                title="Refresh recommendations"
                className="p-2 rounded-full hover:bg-[#F1F3F4] text-[#5F6368] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshingInsights ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            <p className="text-xs text-[#3C4043] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E8EAED] text-justify">
              {insights.summary}
            </p>

            {/* Positive Observations */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E8E3E]">
                Positive Observations
              </div>
              <ul className="space-y-2">
                {insights.positiveObservations.map((obs, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-[#3C4043] leading-relaxed text-justify"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Areas of Improvement */}
            {insights.areasOfImprovement.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#F1F3F4]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#D95D0B]">
                  High-Leverage Focus Areas
                </div>
                <ul className="space-y-2">
                  {insights.areasOfImprovement.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-[#3C4043] leading-relaxed pl-3 border-l-2 border-[#FBBC04] text-justify"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Grooming & Physique Action Plan */}
            <div className="space-y-2 pt-2 border-t border-[#F1F3F4]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#1A73E8]">
                Actionable Presentation Plan
              </div>
              <ul className="space-y-2">
                {[...insights.groomingAndStyleTips.slice(0, 2), ...insights.physiqueAndPosturePlan.slice(0, 2)].map(
                  (tip, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-[#5F6368] leading-relaxed bg-[#F8FAFC] px-3 py-2 rounded-xl text-justify"
                    >
                      {tip}
                    </li>
                  )
                )}
              </ul>
            </div>

            {!settings.ollama.enabled && (
              <Link
                href="/settings"
                className="block text-center text-[11px] font-semibold text-[#8E24AA] hover:underline pt-1"
              >
                Optional: Connect local Ollama LLM in Settings →
              </Link>
            )}
          </section>

          {/* Recent Local Scan History */}
          <section className="fit-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#202124]">
                Recent Scan History
              </h3>
              <Link
                href="/progress"
                className="text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                All ({facialScans.length + physiqueScans.length})
              </Link>
            </div>
            {facialScans.length + physiqueScans.length === 0 ? (
              <p className="text-xs text-[#70757A]">
                Your locally saved facial and physique scans will appear here.
              </p>
            ) : (
              <div className="space-y-2">
                {[
                  ...facialScans.slice(0, 3).map((s) => ({
                    id: s.id,
                    type: "Facial Scan" as const,
                    date: s.createdAt,
                    score: s.scores.facialAesthetics,
                    href: "/facial",
                    dot: "bg-[#4285F4]",
                  })),
                  ...physiqueScans.slice(0, 3).map((s) => ({
                    id: s.id,
                    type: "Physique Scan" as const,
                    date: s.createdAt,
                    score: s.scores.physiquePresentation,
                    href: "/physique",
                    dot: "bg-[#34A853]",
                  })),
                ]
                  .sort(
                    (a, b) =>
                      new Date(b.date).getTime() - new Date(a.date).getTime()
                  )
                  .slice(0, 5)
                  .map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F3F4] transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                        <div>
                          <div className="text-xs font-semibold text-[#202124]">
                            {item.type}
                          </div>
                          <div className="text-[11px] text-[#70757A]">
                            {formatRelativeDate(item.date)}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#202124] tabular-nums">
                        {item.score.toFixed(2)}/100
                      </span>
                    </Link>
                  ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
