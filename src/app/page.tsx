"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Camera,
  FileBarChart2,
  ScanFace,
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
import {
  computeOverallSummary,
  computeProfileCompletion,
  round2,
} from "@/lib/scoring/engine";

function formatShortDate(iso: string | null): string {
  if (!iso) return "No scans yet";
  return new Date(iso).toLocaleDateString(undefined, {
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
    settings,
    setOnboardingOpen,
  } = useApp();

  const completionPct = useMemo(
    () => computeProfileCompletion(profile),
    [profile]
  );

  const lastScanIso = useMemo(() => {
    const dates = [
      latestFacialScan?.createdAt,
      latestPhysiqueScan?.createdAt,
    ].filter(Boolean) as string[];
    if (dates.length === 0) return null;
    return dates.sort(
      (a, b) => new Date(b).getTime() - new Date(a).getTime()
    )[0];
  }, [latestFacialScan, latestPhysiqueScan]);

  const previousDelta = useMemo(() => {
    const prevFacial =
      facialScans[1] ??
      (facialScans.length === 1 && physiqueScans.length > 1
        ? facialScans[0]
        : null);
    const prevPhysique =
      physiqueScans[1] ??
      (physiqueScans.length === 1 && facialScans.length > 1
        ? physiqueScans[0]
        : null);
    if (!prevFacial && !prevPhysique) return null;
    if (facialScans.length < 2 && physiqueScans.length < 2) return null;
    const prevSummary = computeOverallSummary(
      prevFacial,
      prevPhysique,
      settings.rubric
    );
    return round2(overallSummary.overallScore - prevSummary.overallScore);
  }, [facialScans, physiqueScans, settings.rubric, overallSummary.overallScore]);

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
        <div className="h-24 rounded-3xl bg-white border border-[#E8EAED]" />
        <div className="h-80 rounded-3xl bg-white border border-[#E8EAED]" />
      </div>
    );
  }

  const greetingName = profile?.displayName || "there";

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="fit-card p-5 sm:p-6 bg-gradient-to-r from-white via-[#F8FBFF] to-[#F3FBF6]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
              Hi, {greetingName}
            </h1>
            <p className="text-xs sm:text-sm text-[#5F6368] mt-1">
              Last scan:{" "}
              <span className="font-semibold text-[#202124]">
                {formatShortDate(lastScanIso)}
              </span>
              {profile?.heightCm ? ` · ${profile.heightCm} cm` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white border border-[#E8EAED] hover:border-[#D2D6DC] cursor-pointer"
            >
              <ProgressRing
                value={completionPct}
                size={40}
                strokeWidth={4.5}
                color="#34A853"
                trackColor="#E6F4EA"
                centerContent={
                  <span className="text-[10px] font-bold text-[#202124]">
                    {completionPct}%
                  </span>
                }
              />
              <div className="text-left">
                <div className="text-xs font-bold text-[#202124]">Profile</div>
                <div className="text-[11px] font-semibold text-[#1A73E8]">
                  Edit
                </div>
              </div>
            </button>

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

      {/* 1. Full Rating (Facial + Physique Combined) Hero Liquid Card */}
      <section className="fit-card p-6 space-y-6 bg-gradient-to-br from-white via-[#FAF7FF] to-[#F4F9FF]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CategoryPill category="overall" label="Full Rating · Facial + Physique" />
            <h2 className="text-lg font-bold text-[#202124] mt-1.5">
              Overall Rating & Potential
            </h2>
          </div>
          <Link
            href="/full"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8E24AA] hover:underline"
          >
            Full Breakdown <ArrowRight className="w-3.5 h-3.5" />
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
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-3.5 py-1.5 rounded-full text-sm font-bold tabular-nums"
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
                  ? `${overallSummary.tier} · ${overallSummary.overallScore.toFixed(2)}/100`
                  : "No Scan Yet"}
              </span>

              {(overallSummary.hasFacial || overallSummary.hasPhysique) && (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E6F4EA] text-[#137333] text-xs font-bold tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Potential: {overallSummary.potentialScore.toFixed(2)} (
                  {overallSummary.potentialTier})
                </span>
              )}

              {previousDelta !== null && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums ${
                    previousDelta >= 0
                      ? "bg-[#E6F4EA] text-[#137333]"
                      : "bg-[#FCE8E6] text-[#C5221F]"
                  }`}
                >
                  {previousDelta >= 0 ? "+" : ""}
                  {previousDelta.toFixed(2)} pts
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white border border-[#E8EAED] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1A73E8]">
                  <span className="w-2 h-2 rounded-full bg-[#4285F4]" />
                  Facial
                </div>
                <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                  {overallSummary.facialComposite !== null
                    ? overallSummary.facialComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#E8EAED] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1E8E3E]">
                  <span className="w-2 h-2 rounded-full bg-[#34A853]" />
                  Physique
                </div>
                <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                  {overallSummary.physiqueComposite !== null
                    ? overallSummary.physiqueComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#E8EAED] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D95D0B]">
                  <span className="w-2 h-2 rounded-full bg-[#F97316]" />
                  Posture
                </div>
                <div className="text-base sm:text-lg font-bold text-[#202124] mt-1 tabular-nums">
                  {overallSummary.postureComposite !== null
                    ? overallSummary.postureComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
            </div>

            {overallSummary.potentialDrivers.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {overallSummary.potentialDrivers.slice(0, 3).map((drv) => (
                  <div
                    key={drv.id}
                    className="rounded-xl bg-[#F3FBF6] border border-[#CEEAD6] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-[11px] font-semibold text-[#202124] truncate">
                      {drv.label}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#137333] tabular-nums shrink-0">
                      +{drv.estimatedGainPts.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-[#E8EAED]">
          <TierScale summary={overallSummary} />
        </div>
      </section>

      {/* 2. Separate Facial Rating & Separate Physique Rating Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Facial Rating Standalone */}
        <section className="fit-card fit-card-interactive p-5 flex flex-col justify-between bg-gradient-to-b from-white to-[#F7FAFF]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E8F0FE] text-[#4285F4] flex items-center justify-center">
                  <ScanFace className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#202124]">
                    Facial Rating
                  </h3>
                  <p className="text-xs text-[#70757A]">
                    {latestFacialScan
                      ? `${latestFacialScan.anglesCaptured.length}/7 views · ${facialOnlySummary.tier}`
                      : "Not scanned"}
                  </p>
                </div>
              </div>
              <Link
                href="/facial"
                className="text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                Details
              </Link>
            </div>

            <div className="flex justify-center my-2">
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

            {latestFacialScan && (
              <div className="grid grid-cols-2 gap-2.5 mt-4">
                {[
                  {
                    label: "Harmony",
                    val: `${latestFacialScan.scores.facialHarmony.toFixed(2)}`,
                  },
                  {
                    label: "Symmetry",
                    val:
                      latestFacialScan.metrics.find(
                        (m) => m.id === "facial_symmetry"
                      )?.displayValue ?? "—",
                  },
                  {
                    label: "fWHR",
                    val:
                      latestFacialScan.metrics.find((m) => m.id === "fwhr")
                        ?.displayValue ?? "—",
                  },
                  {
                    label: "Potential",
                    val: `${facialOnlySummary.potentialScore.toFixed(2)}`,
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
            )}
          </div>

          <Link
            href="/scan?mode=facial"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC] text-xs font-semibold transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            {latestFacialScan ? "Scan Face" : "Start Facial Scan"}
          </Link>
        </section>

        {/* Physique Rating Standalone */}
        <section className="fit-card fit-card-interactive p-5 flex flex-col justify-between bg-gradient-to-b from-white to-[#F4FBF6]">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E6F4EA] text-[#34A853] flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#202124]">
                    Physique Rating
                  </h3>
                  <p className="text-xs text-[#70757A]">
                    {latestPhysiqueScan
                      ? `${latestPhysiqueScan.anglesCaptured.length}/3 views · ${physiqueOnlySummary.tier}`
                      : "Not scanned"}
                  </p>
                </div>
              </div>
              <Link
                href="/physique"
                className="text-xs font-semibold text-[#1E8E3E] hover:underline"
              >
                Details
              </Link>
            </div>

            <div className="flex justify-center my-2">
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

            {latestPhysiqueScan && (
              <div className="grid grid-cols-2 gap-2.5 mt-4">
                {[
                  {
                    label: "V-Taper",
                    val: `${latestPhysiqueScan.scores.vTaper.toFixed(2)}`,
                  },
                  {
                    label: "Shoulder Ratio",
                    val:
                      latestPhysiqueScan.metrics.find(
                        (m) => m.id === "shoulder_to_waist_visual"
                      )?.displayValue ?? "—",
                  },
                  {
                    label: "Posture",
                    val: `${latestPhysiqueScan.scores.posture.toFixed(2)}`,
                  },
                  {
                    label: "Potential",
                    val: `${physiqueOnlySummary.potentialScore.toFixed(2)}`,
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
            )}
          </div>

          <Link
            href="/scan?mode=physique"
            className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6] text-xs font-semibold transition-colors"
          >
            <Activity className="w-3.5 h-3.5" />
            {latestPhysiqueScan ? "Scan Physique" : "Start Physique Scan"}
          </Link>
        </section>
      </div>

      {/* 3. Progress Chart + Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 fit-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-[#202124]">Progress</h3>
            <Link
              href="/progress"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D95D0B] hover:underline"
            >
              History <ArrowRight className="w-3.5 h-3.5" />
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
              <TrendingUp className="w-6 h-6 text-[#9AA0A6] mb-1.5" />
              <p className="text-xs text-[#70757A]">No scan history yet.</p>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 fit-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#202124]">Recent Scans</h3>
            <Link
              href="/report"
              className="text-xs font-semibold text-[#8E24AA] hover:underline"
            >
              Report
            </Link>
          </div>

          {facialScans.length + physiqueScans.length === 0 ? (
            <p className="text-xs text-[#70757A]">No scans yet.</p>
          ) : (
            <div className="space-y-2">
              {[
                ...facialScans.slice(0, 3).map((s) => ({
                  id: s.id,
                  type: "Facial" as const,
                  date: s.createdAt,
                  score: s.scores.facialAesthetics,
                  href: "/facial",
                  dot: "bg-[#4285F4]",
                })),
                ...physiqueScans.slice(0, 3).map((s) => ({
                  id: s.id,
                  type: "Physique" as const,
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
                          {formatShortDate(item.date)}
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

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F3F4]">
            <Link
              href="/report"
              className="flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#F3E8FD] text-[#8E24AA] text-xs font-semibold hover:bg-[#E7D0FA]"
            >
              <FileBarChart2 className="w-3.5 h-3.5" />
              Export Card
            </Link>
            <Link
              href="/profile"
              className="flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#FEF3E6] text-[#D95D0B] text-xs font-semibold hover:bg-[#FDE6CC]"
            >
              <User className="w-3.5 h-3.5" />
              Profile
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
