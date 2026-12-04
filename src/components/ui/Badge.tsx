"use client";

import React from "react";
import { AnalysisCategory, ConfidenceLevel, DataSourceType } from "@/types";

export function SourceBadge({ source }: { source: DataSourceType }) {
  const styles: Record<DataSourceType, { bg: string; text: string; label: string }> = {
    user_entered: {
      bg: "bg-[#E6F4EA]",
      text: "text-[#137333]",
      label: "User Entered",
    },
    cv_estimate: {
      bg: "bg-[#E8F0FE]",
      text: "text-[#1967D2]",
      label: "CV Estimate",
    },
    calculated_ratio: {
      bg: "bg-[#F3E8FD]",
      text: "text-[#7627BB]",
      label: "Calculated Ratio",
    },
  };
  const s = styles[source];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.bg} ${s.text}`}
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
  const styles: Record<ConfidenceLevel, { dot: string; text: string; bg: string; label: string }> = {
    high: {
      dot: "bg-[#34A853]",
      text: "text-[#137333]",
      bg: "bg-[#F1F8F3]",
      label: "High conf.",
    },
    moderate: {
      dot: "bg-[#FBBC04]",
      text: "text-[#B06000]",
      bg: "bg-[#FEF7E0]",
      label: "Moderate conf.",
    },
    low: {
      dot: "bg-[#EA4335]",
      text: "text-[#C5221F]",
      bg: "bg-[#FCE8E6]",
      label: "Low conf.",
    },
  };
  const s = styles[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${s.bg} ${s.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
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
  const styles: Record<AnalysisCategory, { bg: string; text: string; defaultLabel: string }> = {
    facial: { bg: "bg-[#E8F0FE]", text: "text-[#1A73E8]", defaultLabel: "Facial" },
    physique: { bg: "bg-[#E6F4EA]", text: "text-[#1E8E3E]", defaultLabel: "Physique" },
    posture: { bg: "bg-[#FEF3E6]", text: "text-[#D95D0B]", defaultLabel: "Posture" },
    overall: { bg: "bg-[#F3E8FD]", text: "text-[#8E24AA]", defaultLabel: "Overall" },
  };
  const s = styles[category];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}
    >
      {label ?? s.defaultLabel}
    </span>
  );
}
