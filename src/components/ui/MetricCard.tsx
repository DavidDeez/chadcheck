"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { MetricDetail } from "@/types";
import { ConfidenceBadge, SourceBadge } from "./Badge";
import { useApp } from "@/context/AppContext";

const ACCENT_BY_CATEGORY = {
  facial: {
    bar: "var(--heat-4)",
    soft: "color-mix(in oklab, var(--heat-4) 18%, transparent)",
    text: "var(--color-ink)",
  },
  physique: {
    bar: "var(--color-success)",
    soft: "color-mix(in oklab, var(--color-success) 18%, transparent)",
    text: "var(--color-success)",
  },
  posture: {
    bar: "var(--heat-5)",
    soft: "color-mix(in oklab, var(--heat-5) 18%, transparent)",
    text: "var(--color-ink-2)",
  },
  overall: {
    bar: "var(--color-accent)",
    soft: "color-mix(in oklab, var(--color-accent) 18%, transparent)",
    text: "var(--color-ink)",
  },
};

interface MetricCardProps {
  metric: MetricDetail;
  defaultShowMethod?: boolean;
}

export function MetricCard({
  metric,
  defaultShowMethod = false,
}: MetricCardProps) {
  const { isAdmin } = useApp();
  const [expanded, setExpanded] = useState(defaultShowMethod);
  const accent = ACCENT_BY_CATEGORY[metric.category];

  return (
    <div className="fit-card fit-card-interactive p-5 flex flex-col justify-between gap-3">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#202124] leading-snug">
              {metric.label}
            </h3>
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <SourceBadge source={metric.source} />
                <ConfidenceBadge
                  level={metric.confidence}
                  score={metric.confidenceScore}
                />
              </div>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-xl font-bold text-[#202124] tracking-tight">
              {metric.displayValue}
            </div>
            <div
              className="text-xs font-semibold mt-0.5 tabular-nums"
              style={{ color: accent.text }}
            >
              {metric.normalizedScore.toFixed(2)}/100
            </div>
          </div>
        </div>

        {/* Visual proportion gauge */}
        <div className="mt-3.5">
          <div className="flex items-center justify-between text-[11px] text-[#70757A] mb-1.5">
            <span>Ideal: {metric.referenceRange}</span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[#F1F3F4] overflow-hidden">
            <div
              className="absolute inset-y-0 left-[28%] right-[28%] rounded-full opacity-55"
              style={{ backgroundColor: accent.soft }}
            />
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(8, Math.min(100, metric.gaugePosition))}%`,
                backgroundColor: accent.bar,
              }}
            />
          </div>
        </div>

        {metric.subValues && metric.subValues.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mt-3">
            {metric.subValues.map((sv) => (
              <div
                key={sv.label}
                className="rounded-xl bg-[#F8FAFC] border border-[#E8EAED] px-2.5 py-1.5 text-center"
              >
                <div className="text-[11px] text-[#70757A]">{sv.label}</div>
                <div className="text-xs font-semibold text-[#202124]">
                  {sv.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs text-[#5F6368] leading-relaxed mt-3 text-justify">
          {metric.explanation}
        </p>
      </div>

      {isAdmin && (
        <div className="pt-2 border-t border-[#F1F3F4]">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F6368] hover:text-[#202124] transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
            <span>Reference methodology</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {expanded && (
            <div className="mt-2 rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#5F6368] leading-relaxed border border-[#E8EAED] text-justify">
              {metric.methodology}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
