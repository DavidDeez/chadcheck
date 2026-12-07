"use client";

import React from "react";
import { AnalysisCategory, ConfidenceLevel, DataSourceType } from "@/types";

export function SourceBadge({ source }: { source: DataSourceType }) {
  const styles: Record<DataSourceType, { text: string; label: string }> = {
    user_entered: {
      text: "text-success",
      label: "User Entered",
    },
    cv_estimate: {
      text: "text-ink-2",
      label: "CV Estimate",
    },
    calculated_ratio: {
      text: "text-ink",
      label: "Calculated Ratio",
    },
  };
  const s = styles[source];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-pill text-[11px] font-medium bg-paper-3 border border-rule ${s.text}`}
    >
      {s.label}
    </span>
  );
}

export function ConfidenceBadge({
  level,
  score,
}: {
  level: ConfidenceLevel;
  score?: number;
}) {
  const styles: Record<ConfidenceLevel, { text: string; label: string }> = {
    high: {
      text: "text-success",
      label: "High conf.",
    },
    moderate: {
      text: "text-ink-2",
      label: "Moderate conf.",
    },
    low: {
      text: "text-error",
      label: "Low conf.",
    },
  };
  const s = styles[level];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-pill text-[11px] font-medium bg-paper-3 border border-rule ${s.text} tabular-nums`}
    >
      {s.label}
      {typeof score === "number" ? ` (${score}%)` : ""}
    </span>
  );
}

export function CategoryPill({
  category,
  label,
}: {
  category: AnalysisCategory;
  label?: string;
}) {
  const defaultLabels: Record<AnalysisCategory, string> = {
    facial: "Facial",
    physique: "Physique",
    posture: "Posture",
    overall: "Overall",
  };
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill text-xs font-medium bg-paper-3 border border-rule text-ink-2">
      {label ?? defaultLabels[category]}
    </span>
  );
}
