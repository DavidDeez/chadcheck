"use client";

import React from "react";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";
import { OverallScoreSummary } from "@/types";

interface TierScaleProps {
  summary: OverallScoreSummary;
  compact?: boolean;
}

/**
 * 10-Segment Subjective Aesthetic Tier Scale Visualizer.
 * Displays all 10 segments (Untapped Baseline -> True Adam), highlighting
 * both the user's Current Segment and their Mathematically Projected Potential Segment.
 */
export function TierScale({ summary, compact = false }: TierScaleProps) {
  const hasScore = summary.hasFacial || summary.hasPhysique;

  return (
    <div className="space-y-3">
      {/* Header row showing Current vs Potential */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-[#202124]">
            10-Segment Aesthetic Scale
          </span>
          {hasScore && (
            <span className="text-[#70757A]">
              (Segment {summary.tierIndex + 1}/10)
            </span>
          )}
        </div>

        {hasScore && (
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px]"
              style={{
                backgroundColor: summary.segments[summary.tierIndex]?.softBg,
                color: summary.tierColor,
              }}
            >
              Now: {summary.overallScore.toFixed(2)} ({summary.tier})
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#70757A]" />
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] font-bold text-[11px]">
              <TrendingUp className="w-3 h-3" />
              Potential: {summary.potentialScore.toFixed(2)} ({summary.potentialTier})
            </span>
          </div>
        )}
      </div>

      {/* 10 Visual Segment Blocks */}
      <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5">
        {summary.segments.map((seg) => {
          const isCurrent = hasScore && seg.index === summary.tierIndex;
          const isPotential =
            hasScore &&
            seg.index === summary.potentialTierIndex &&
            seg.index !== summary.tierIndex;
          const isInUpsideRange =
            hasScore &&
            seg.index > summary.tierIndex &&
            seg.index <= summary.potentialTierIndex;

          return (
            <div
              key={seg.tier}
              className={`relative rounded-xl p-2 border text-center transition-all ${
                isCurrent
                  ? "ring-2 ring-offset-1 shadow-xs scale-[1.02]"
                  : isPotential
                    ? "border-dashed border-2 border-[#34A853] bg-[#E6F4EA]/50"
                    : isInUpsideRange
                      ? "bg-[#E6F4EA]/25 border-[#CEEAD6]"
                      : "bg-[#F8FAFC] border-[#E8EAED] opacity-80"
              }`}
              style={
                isCurrent
                  ? {
                      backgroundColor: seg.softBg,
                      borderColor: seg.color,
                      // @ts-expect-error Tailwind CSS ring color variable
                      "--tw-ring-color": seg.color,
                    }
                  : undefined
              }
            >
              {/* Color bar header */}
              <div
                className="h-1.5 w-full rounded-full mb-1.5"
                style={{ backgroundColor: seg.color }}
              />

              <div
                className={`font-bold leading-tight truncate ${
                  compact ? "text-[10px]" : "text-[11px]"
                }`}
                style={{ color: isCurrent ? seg.color : "#202124" }}
                title={`${seg.tier} (${seg.minScore.toFixed(0)}–${seg.maxScore.toFixed(2)})`}
              >
                {seg.shortLabel}
              </div>

              <div className="text-[9px] text-[#70757A] mt-0.5 tabular-nums">
                {seg.minScore.toFixed(0)}+
              </div>

              {isCurrent && (
                <div
                  className="mt-1 inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white leading-none"
                  style={{ backgroundColor: seg.color }}
                >
                  YOU
                </div>
              )}

              {isPotential && (
                <div className="mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[#34A853] text-white leading-none">
                  <Sparkles className="w-2.5 h-2.5" />
                  MAX
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
