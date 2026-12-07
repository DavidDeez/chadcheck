"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  Camera,
  FileBarChart2,
  Layers,
  ScanFace,
  Send,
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
import { Accordion } from "@/components/ui/Accordion";
import { DailyRoutineCard } from "@/components/ui/DailyRoutineCard";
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
    session,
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
        <div className="h-24 rounded-3xl fit-card" />
        <div className="h-80 rounded-3xl fit-card" />
      </div>
    );
  }

  const greetingName = profile?.displayName || "there";
  const isFemale = profile?.gender === "female";
  const totalScans = facialScans.length + physiqueScans.length;
  const hasAnyScore = overallSummary.hasFacial || overallSummary.hasPhysique;

  return (
    <div className="space-y-6">
      {/* STEP 1: Welcome & Primary Action CTA */}
      <section className="fit-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-ink">
              Hi, {greetingName}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-muted mt-1.5">
              <span>
                Last scan{" "}
                <strong className="font-medium text-ink">
                  {formatShortDate(lastScanIso)}
                </strong>
              </span>
              {profile?.heightCm ? (
                <span className="text-ink-2 tabular-nums">
                  {profile.heightCm} cm
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-[auto_1fr] sm:flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-well bg-paper border border-rule hover:bg-paper-3 cursor-pointer transition-colors"
            >
              <ProgressRing
                value={completionPct}
                size={38}
                strokeWidth={4}
                color="var(--color-accent)"
                trackColor="var(--color-paper-3)"
                centerContent={
                  <span className="text-[10px] font-medium text-ink tabular-nums">
                    {completionPct}%
                  </span>
                }
              />
              <div className="text-left">
                <div className="text-xs font-medium text-ink">Profile</div>
                <div className="text-xs text-muted">Edit</div>
              </div>
            </button>

            {/* Primary Kiln Ember CTA with Hover Win-Text & Looping Paper-Plane Icon */}
            <Link
              href="/scan"
              className="btn-kiln-primary cc-cta-delight group relative w-full sm:w-auto sm:min-w-[168px] text-sm overflow-hidden"
            >
              <span className="relative h-5 overflow-hidden flex items-center">
                <span className="block transition-transform duration-300 group-hover:-translate-y-full">
                  New Scan
                </span>
                <span className="absolute inset-0 flex items-center justify-center translate-y-full transition-transform duration-300 group-hover:translate-y-0 whitespace-nowrap">
                  Level Up Now
                </span>
              </span>
              <span className="relative w-4 h-4 overflow-visible inline-flex items-center justify-center">
                <Send className="cc-plane-icon w-4 h-4" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* STEP 2: Full Composite Rating (Facial + Physique Combined) */}
      <section className="fit-card p-5 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <CategoryPill category="overall" label="Full Rating" />
            <Link
              href="/full"
              className="text-xs font-medium text-ink-2 hover:text-ink hover:underline whitespace-nowrap shrink-0 transition-colors"
            >
              Full Breakdown
            </Link>
          </div>
          <h2 className="font-display text-xl sm:text-2xl text-ink">
            Overall Composite Rating
          </h2>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-7">
          <LiquidRatingOrb
            score={overallSummary.overallScore}
            potentialScore={overallSummary.potentialScore}
            hasData={hasAnyScore}
            tierLabel={overallSummary.tier}
            potentialTierLabel={overallSummary.potentialTier}
            theme="full"
            size={218}
          />

          <div className="flex-1 w-full space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-pill bg-paper-3 border border-rule text-sm font-medium text-ink tabular-nums">
                {hasAnyScore
                  ? `${overallSummary.tier} (${overallSummary.overallScore.toFixed(2)}/100)`
                  : "No Scan Yet"}
              </span>

              {hasAnyScore && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-paper border border-rule text-success text-xs font-medium tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Potential {overallSummary.potentialScore.toFixed(2)} (
                  {overallSummary.potentialTier})
                </span>
              )}

              {previousDelta !== null && (
                <span
                  className={`px-3 py-1 rounded-pill bg-paper border border-rule text-xs font-medium tabular-nums ${
                    previousDelta >= 0 ? "text-success" : "text-error"
                  }`}
                >
                  {previousDelta >= 0 ? "+" : ""}
                  {previousDelta.toFixed(2)} pts
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-well bg-paper border border-rule p-3">
                <div className="text-xs text-muted">Facial</div>
                <div className="figure-kiln text-lg sm:text-xl text-ink mt-1">
                  {overallSummary.facialComposite !== null
                    ? overallSummary.facialComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-well bg-paper border border-rule p-3">
                <div className="text-xs text-muted">Physique</div>
                <div className="figure-kiln text-lg sm:text-xl text-ink mt-1">
                  {overallSummary.physiqueComposite !== null
                    ? overallSummary.physiqueComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
              <div className="rounded-well bg-paper border border-rule p-3">
                <div className="text-xs text-muted">Posture</div>
                <div className="figure-kiln text-lg sm:text-xl text-ink mt-1">
                  {overallSummary.postureComposite !== null
                    ? overallSummary.postureComposite.toFixed(2)
                    : "—"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STEP 3: Standalone Pillars (Facial Rating & Physique Rating) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Facial Rating Standalone */}
        <section className="fit-card fit-card-hover p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-well bg-paper border border-rule text-ink flex items-center justify-center">
                  <ScanFace className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg text-ink">
                    Facial Rating
                  </h3>
                  <p className="text-xs text-muted">
                    {latestFacialScan
                      ? `${latestFacialScan.anglesCaptured.length}/7 views, ${facialOnlySummary.tier}`
                      : "Not scanned"}
                  </p>
                </div>
              </div>
              <Link
                href="/facial"
                className="text-xs font-medium text-ink-2 hover:text-ink hover:underline transition-colors"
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
                    className="rounded-well bg-paper border border-rule p-2.5"
                  >
                    <div className="text-xs text-muted">{stat.label}</div>
                    <div className="figure-kiln text-base text-ink mt-0.5">
                      {stat.val}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/scan?mode=facial"
            className="btn-kiln-ghost mt-4 w-full text-xs"
          >
            <Camera className="w-3.5 h-3.5" />
            {latestFacialScan ? "Scan Face" : "Start Facial Scan"}
          </Link>
        </section>

        {/* Physique Rating Standalone */}
        <section className="fit-card fit-card-hover p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-well bg-paper border border-rule text-ink flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg text-ink">
                    Physique Rating
                  </h3>
                  <p className="text-xs text-muted">
                    {latestPhysiqueScan
                      ? `${latestPhysiqueScan.anglesCaptured.length}/3 views, ${physiqueOnlySummary.tier}`
                      : "Not scanned"}
                  </p>
                </div>
              </div>
              <Link
                href="/physique"
                className="text-xs font-medium text-ink-2 hover:text-ink hover:underline transition-colors"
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
                    label: isFemale ? "Hourglass" : "V-Taper",
                    val: `${latestPhysiqueScan.scores.vTaper.toFixed(2)}`,
                  },
                  {
                    label: isFemale ? "Shoulder Balance" : "Shoulder Ratio",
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
                    className="rounded-well bg-paper border border-rule p-2.5"
                  >
                    <div className="text-xs text-muted">{stat.label}</div>
                    <div className="figure-kiln text-base text-ink mt-0.5">
                      {stat.val}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/scan?mode=physique"
            className="btn-kiln-ghost mt-4 w-full text-xs"
          >
            <Activity className="w-3.5 h-3.5" />
            {latestPhysiqueScan ? "Scan Physique" : "Start Physique Scan"}
          </Link>
        </section>
      </div>

      {/* STEP 4: Personalized Daily Glow-Up Routine & Streak Tracker */}
      <DailyRoutineCard
        accountId={session?.accountId ?? "local"}
        gender={profile?.gender}
        facialScan={latestFacialScan}
        physiqueScan={latestPhysiqueScan}
      />

      {/* STEP 5: Secondary Details Folded into Clean Smoked Accordions */}
      <div className="space-y-4">
        <Accordion
          title="10-Segment Scale & Potential Drivers"
          subtitle={
            hasAnyScore
              ? `Segment ${overallSummary.tierIndex + 1}/10, up to +${overallSummary.potentialGain.toFixed(2)} pts upside`
              : "Expand to preview all 10 rating tiers"
          }
          icon={<Layers className="w-4 h-4 text-ink-2" />}
          badge={
            hasAnyScore ? (
              <span className="px-2.5 py-0.5 rounded-pill bg-paper border border-rule text-success text-xs font-medium tabular-nums">
                Target {overallSummary.potentialTier}
              </span>
            ) : undefined
          }
        >
          <div className="space-y-4 pt-2">
            <TierScale summary={overallSummary} />
            {overallSummary.potentialDrivers.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                {overallSummary.potentialDrivers.slice(0, 3).map((drv) => (
                  <div
                    key={drv.id}
                    className="rounded-well bg-paper border border-rule p-3 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-ink truncate">
                      {drv.label}
                    </span>
                    <span className="text-xs font-medium text-success tabular-nums shrink-0">
                      +{drv.estimatedGainPts.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Accordion>

        <Accordion
          title="Progress Trend & Recent Scans"
          subtitle={
            totalScans > 0
              ? `${totalScans} scan${totalScans === 1 ? "" : "s"} recorded`
              : "Historical trend and scan log"
          }
          icon={<TrendingUp className="w-4 h-4 text-ink-2" />}
          badge={
            <span className="px-2.5 py-0.5 rounded-pill bg-paper border border-rule text-ink-2 text-xs font-medium tabular-nums">
              {totalScans} total
            </span>
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 items-start">
            <div className="lg:col-span-8">
              {chartData.length > 0 ? (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--color-rule)"
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[30, 100]}
                        tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "14px",
                          backgroundColor: "var(--color-paper-2)",
                          border: "1px solid var(--color-rule)",
                          fontSize: "12px",
                          color: "var(--color-ink)",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="facial"
                        name="Facial"
                        stroke="var(--heat-4)"
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="physique"
                        name="Physique"
                        stroke="var(--color-success)"
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="posture"
                        name="Posture"
                        stroke="var(--heat-5)"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-40 rounded-well bg-paper border border-dashed border-rule flex flex-col items-center justify-center text-center p-4">
                  <TrendingUp className="w-6 h-6 text-muted mb-1.5" />
                  <p className="text-xs text-muted">No scan history yet.</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-2.5">
              {totalScans === 0 ? (
                <p className="text-xs text-muted">No recent scans.</p>
              ) : (
                [
                  ...facialScans.slice(0, 3).map((s) => ({
                    id: s.id,
                    type: "Facial" as const,
                    date: s.createdAt,
                    score: s.scores.facialAesthetics,
                    href: "/facial",
                  })),
                  ...physiqueScans.slice(0, 3).map((s) => ({
                    id: s.id,
                    type: "Physique" as const,
                    date: s.createdAt,
                    score: s.scores.physiquePresentation,
                    href: "/physique",
                  })),
                ]
                  .sort(
                    (a, b) =>
                      new Date(b.date).getTime() - new Date(a.date).getTime()
                  )
                  .slice(0, 4)
                  .map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="flex items-center justify-between px-3 py-2.5 rounded-well bg-paper border border-rule hover:bg-paper-3 transition-colors"
                    >
                      <div>
                        <div className="text-xs font-medium text-ink">
                          {item.type}
                        </div>
                        <div className="text-xs text-muted">
                          {formatShortDate(item.date)}
                        </div>
                      </div>
                      <span className="figure-kiln text-sm text-ink">
                        {item.score.toFixed(2)}/100
                      </span>
                    </Link>
                  ))
              )}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  href="/report"
                  className="btn-kiln-ghost text-xs min-h-[36px]"
                >
                  <FileBarChart2 className="w-3.5 h-3.5" />
                  Export Card
                </Link>
                <Link
                  href="/profile"
                  className="btn-kiln-ghost text-xs min-h-[36px]"
                >
                  <User className="w-3.5 h-3.5" />
                  Profile
                </Link>
              </div>
            </div>
          </div>
        </Accordion>
      </div>
    </div>
  );
}
