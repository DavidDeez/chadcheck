"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  Minus,
  Ruler,
  TrendingUp,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/context/AppContext";
import { BeforeAfterSlider } from "@/components/ui/BeforeAfterSlider";
import { checkScanComparability } from "@/lib/scoring/engine";
import { EmptyState } from "@/components/ui/EmptyState";

function DeltaPill({ delta, suffix = "" }: { delta: number; suffix?: string }) {
  const rounded = Math.round(delta * 100) / 100;
  if (Math.abs(rounded) < 0.01) {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F3F4] text-[#5F6368]">
        <Minus className="w-3 h-3" /> 0{suffix}
      </span>
    );
  }
  const positive = rounded > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
        positive
          ? "bg-[#E6F4EA] text-[#137333]"
          : "bg-[#FCE8E6] text-[#C5221F]"
      }`}
    >
      {positive ? (
        <ArrowUpRight className="w-3 h-3" />
      ) : (
        <ArrowDownRight className="w-3 h-3" />
      )}
      {positive ? "+" : ""}
      {rounded}
      {suffix}
    </span>
  );
}

export default function ProgressTrackingPage() {
  const { facialScans, physiqueScans, manualMeasurements } = useApp();

  const [compareType, setCompareType] = useState<"facial" | "physique">("facial");
  const [currentScanId, setCurrentScanId] = useState<string>("");
  const [baselineScanId, setBaselineScanId] = useState<string>("");

  const facialHistory = useMemo(
    () =>
      [...facialScans].reverse().map((s) => ({
        date: new Date(s.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        aesthetics: s.scores.facialAesthetics,
        harmony: s.scores.facialHarmony,
        symmetry: s.scores.facialSymmetry,
        quality: s.averageQuality,
      })),
    [facialScans]
  );

  const physiqueHistory = useMemo(
    () =>
      [...physiqueScans].reverse().map((s) => ({
        date: new Date(s.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        physique: s.scores.physiquePresentation,
        vTaper: s.scores.vTaper,
        posture: s.scores.posture,
        symmetry: s.scores.upperBodySymmetry,
      })),
    [physiqueScans]
  );

  const measurementHistory = useMemo(
    () =>
      [...manualMeasurements].reverse().map((m) => ({
        date: new Date(m.recordedAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        weight: m.weightKg ?? null,
        shoulders: m.shoulderCircumferenceCm ?? null,
        chest: m.chestCircumferenceCm ?? null,
        waist: m.waistCircumferenceCm ?? null,
        arm: m.armCircumferenceCm ?? null,
      })),
    [manualMeasurements]
  );

  // Active pair for comparison
  const activeList = compareType === "facial" ? facialScans : physiqueScans;
  const currentScan =
    activeList.find((s) => s.id === currentScanId) ?? activeList[0] ?? null;
  const baselineScan =
    activeList.find((s) => s.id === baselineScanId) ?? activeList[1] ?? null;

  const comparability = useMemo(() => {
    if (!currentScan || !baselineScan) return null;
    return checkScanComparability(currentScan, baselineScan);
  }, [currentScan, baselineScan]);

  const hasAnyHistory =
    facialScans.length > 0 ||
    physiqueScans.length > 0 ||
    manualMeasurements.length > 0;

  if (!hasAnyHistory) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<TrendingUp className="w-7 h-7" />}
          title="No Longitudinal History Yet"
          description="Complete repeat Facial or Physique scans, or log manual measurements in My Profile, to track changes over time with interactive graphs."
          actionLabel="Open Scan Centre"
          actionHref="/scan"
          accentBg="bg-[#FEF3E6] text-[#F97316]"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
            Progress Tracking
          </h1>
          <p className="text-sm text-[#5F6368] mt-0.5">
            Longitudinal facial, physique, posture, and manual measurement trends.
          </p>
        </div>

        <Link
          href="/scan"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs sm:text-sm font-semibold shadow-xs self-start"
        >
          <Camera className="w-4 h-4" />
          Record New Scan
        </Link>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Facial Metric History */}
        <section className="fit-card p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#202124]">
              Facial Metric History
            </h2>
            <p className="text-xs text-[#70757A]">
              {facialScans.length} scan{facialScans.length === 1 ? "" : "s"} stored locally
            </p>
          </div>
          {facialHistory.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={facialHistory} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                  <YAxis domain={[35, 100]} tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "14px",
                      backgroundColor: "var(--color-paper-2)",
                      border: "1px solid var(--color-rule)",
                      color: "var(--color-ink)",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line type="monotone" dataKey="aesthetics" name="Aesthetics" stroke="var(--color-accent)" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  <Line type="monotone" dataKey="harmony" name="Harmony" stroke="var(--heat-5)" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="symmetry" name="Symmetry" stroke="var(--color-success)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex items-center justify-center text-xs text-[#70757A]">
              Run a facial scan to populate this chart.
            </div>
          )}
        </section>

        {/* Physique & Posture History */}
        <section className="fit-card p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#202124]">
              Physique & Posture History
            </h2>
            <p className="text-xs text-[#70757A]">
              {physiqueScans.length} scan{physiqueScans.length === 1 ? "" : "s"} stored locally
            </p>
          </div>
          {physiqueHistory.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={physiqueHistory} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                  <YAxis domain={[35, 100]} tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "14px",
                      backgroundColor: "var(--color-paper-2)",
                      border: "1px solid var(--color-rule)",
                      color: "var(--color-ink)",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line type="monotone" dataKey="physique" name="Physique" stroke="var(--color-success)" strokeWidth={2.5} dot={{ r: 3.5 }} />
                  <Line type="monotone" dataKey="vTaper" name="Silhouette" stroke="var(--color-accent)" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="posture" name="Posture" stroke="var(--heat-5)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-52 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex items-center justify-center text-xs text-[#70757A]">
              Run an upper-body physique scan to populate this chart.
            </div>
          )}
        </section>
      </div>

      {/* Scan-to-Scan Comparison Tool with Quality/Lighting Guard */}
      <section className="fit-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#202124]">
              Scan-to-Scan Comparison
            </h2>
            <p className="text-xs text-[#70757A]">
              Compare any two personal scans side-by-side with automatic lighting & quality checks.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-full bg-[#F8FAFC] border border-[#E8EAED]">
            <button
              type="button"
              onClick={() => {
                setCompareType("facial");
                setCurrentScanId("");
                setBaselineScanId("");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                compareType === "facial"
                  ? "bg-[#4285F4] text-white"
                  : "text-[#5F6368]"
              }`}
            >
              Facial ({facialScans.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setCompareType("physique");
                setCurrentScanId("");
                setBaselineScanId("");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                compareType === "physique"
                  ? "bg-[#34A853] text-white"
                  : "text-[#5F6368]"
              }`}
            >
              Physique ({physiqueScans.length})
            </button>
          </div>
        </div>

        {activeList.length < 2 ? (
          <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] p-6 text-center text-xs text-[#5F6368]">
            Record at least 2 {compareType} scans to unlock side-by-side metric comparison.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#70757A] mb-1">
                  Baseline Scan (Earlier)
                </label>
                <select
                  value={baselineScan?.id ?? ""}
                  onChange={(e) => setBaselineScanId(e.target.value)}
                  className="w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2 text-xs font-semibold text-[#202124]"
                >
                  {activeList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {new Date(s.createdAt).toLocaleString()} · Quality {s.averageQuality}/100 · Light {s.averageLighting}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#70757A] mb-1">
                  Current Scan (Comparison)
                </label>
                <select
                  value={currentScan?.id ?? ""}
                  onChange={(e) => setCurrentScanId(e.target.value)}
                  className="w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2 text-xs font-semibold text-[#202124]"
                >
                  {activeList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {new Date(s.createdAt).toLocaleString()} · Quality {s.averageQuality}/100 · Light {s.averageLighting}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Required Scan Condition / Quality Difference Warning */}
            {comparability && !comparability.comparable && comparability.warning && (
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#FEF7E0] border border-[#FBBC04] text-xs text-[#8D4E00]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#E37400]" />
                <div>
                  <strong className="block">Scan Condition Mismatch Warning</strong>
                  <span>{comparability.warning}</span>
                </div>
              </div>
            )}

            {currentScan && baselineScan && (
              <>
                {(() => {
                  const beforeThumb =
                    baselineScan.angleDetails.front?.thumbnailDataUrl;
                  const afterThumb =
                    currentScan.angleDetails.front?.thumbnailDataUrl;
                  const beforeScore =
                    "facialAesthetics" in baselineScan.scores
                      ? baselineScan.scores.facialAesthetics
                      : baselineScan.scores.physiquePresentation;
                  const afterScore =
                    "facialAesthetics" in currentScan.scores
                      ? currentScan.scores.facialAesthetics
                      : currentScan.scores.physiquePresentation;

                  if (beforeThumb && afterThumb) {
                    return (
                      <div className="pb-4 border-b border-rule">
                        <BeforeAfterSlider
                          beforeSrc={beforeThumb}
                          afterSrc={afterThumb}
                          beforeLabel={new Date(
                            baselineScan.createdAt
                          ).toLocaleDateString()}
                          afterLabel={new Date(
                            currentScan.createdAt
                          ).toLocaleDateString()}
                          beforeScore={beforeScore}
                          afterScore={afterScore}
                        />
                      </div>
                    );
                  }
                  return (
                    <div className="rounded-well bg-paper border border-rule px-4 py-3 text-xs text-muted flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Want a visual Before / After photo slider here? Enable
                        local scan thumbnails in Settings.
                      </span>
                      <Link
                        href="/settings"
                        className="text-ink font-medium hover:underline shrink-0"
                      >
                        Open Settings
                      </Link>
                    </div>
                  );
                })()}

                <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E8EAED] text-[#70757A]">
                      <th className="py-2.5 pr-4 font-semibold">Metric</th>
                      <th className="py-2.5 px-3 font-semibold">Baseline</th>
                      <th className="py-2.5 px-3 font-semibold">Current</th>
                      <th className="py-2.5 pl-3 font-semibold text-right">
                        Index Change
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F4]">
                    {currentScan.metrics.map((m) => {
                      const prev = baselineScan.metrics.find((b) => b.id === m.id);
                      const delta = prev
                        ? m.normalizedScore - prev.normalizedScore
                        : 0;
                      return (
                        <tr key={m.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-2.5 pr-4 font-semibold text-[#202124]">
                            {m.label}
                          </td>
                          <td className="py-2.5 px-3 text-[#5F6368]">
                            {prev ? prev.displayValue : "—"}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#202124]">
                            {m.displayValue}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <DeltaPill delta={delta} suffix=" pts" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </>
        )}
      </section>

      {/* Manual Measurements History Chart */}
      <section className="fit-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-[#34A853]" />
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Manual Body Measurement History
              </h2>
              <p className="text-xs text-[#70757A]">
                User-entered tape measurements & weight tracked over time
              </p>
            </div>
          </div>
          <Link
            href="/profile"
            className="text-xs font-semibold text-[#1E8E3E] hover:underline"
          >
            Log measurement →
          </Link>
        </div>

        {measurementHistory.length > 0 ? (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurementHistory} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F3F4" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#70757A" }} />
                <YAxis tick={{ fontSize: 11, fill: "#70757A" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #E8EAED",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line type="monotone" dataKey="shoulders" name="Shoulders (cm)" stroke="#4285F4" strokeWidth={2.5} connectNulls />
                <Line type="monotone" dataKey="chest" name="Chest (cm)" stroke="#34A853" strokeWidth={2.5} connectNulls />
                <Line type="monotone" dataKey="waist" name="Waist (cm)" stroke="#F97316" strokeWidth={2.5} connectNulls />
                <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#8E24AA" strokeWidth={2.5} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-40 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex items-center justify-center text-xs text-[#70757A]">
            No manual measurements logged yet.
          </div>
        )}
      </section>
    </div>
  );
}
