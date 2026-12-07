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
 * Uses Kiln's thermal heat progression (ash -> oxblood -> ember -> amber -> white heat).
 */
export function TierScale({ summary, compact = false }: TierScaleProps) {
  const hasScore = summary.hasFacial || summary.hasPhysique;

  return (
    <div className="space-y-3">
      {/* Header row showing Current vs Potential */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium text-ink">
            10-Segment Aesthetic Scale
          </span>
          {hasScore && (
            <span className="text-muted tabular-nums">
              Segment {summary.tierIndex + 1}/10
            </span>
          )}
        </div>

        {hasScore && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-paper-3 border border-rule text-ink font-medium text-[11px] tabular-nums">
              Now {summary.overallScore.toFixed(2)} ({summary.tier})
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-muted" />
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-paper border border-rule text-success font-medium text-[11px] tabular-nums">
              <TrendingUp className="w-3 h-3" />
              Potential {summary.potentialScore.toFixed(2)} (
              {summary.potentialTier})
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
              className={`relative rounded-xl p-2 border text-center transition-colors ${
                isCurrent
                  ? "bg-paper-3 border-accent"
                  : isPotential
                    ? "border-dashed border-success bg-paper-2"
                    : isInUpsideRange
                      ? "bg-paper-2 border-rule"
                      : "bg-paper border-rule opacity-85"
              }`}
              style={
                isCurrent
                  ? {
                      backgroundColor: seg.softBg,
                      borderColor: seg.color,
                    }
                  : undefined
              }
            >
              {/* Kiln thermal heat bar header */}
              <div
                className="h-1.5 w-full rounded-pill mb-1.5"
                style={{ backgroundColor: seg.color }}
              />

              <div
                className={`font-medium leading-tight truncate text-ink ${
                  compact ? "text-[10px]" : "text-[11px]"
                }`}
                title={`${seg.tier} (${seg.minScore.toFixed(0)}–${seg.maxScore.toFixed(2)})`}
              >
                {seg.shortLabel}
              </div>

              <div className="text-[10px] text-muted mt-0.5 tabular-nums">
                {seg.minScore.toFixed(0)}+
              </div>

              {isCurrent && (
                <div
                  className="mt-1 inline-block px-1.5 py-0.5 rounded-pill text-[9px] font-semibold text-accent-ink leading-none"
                  style={{ backgroundColor: seg.color }}
                >
                  You
                </div>
              )}

              {isPotential && (
                <div className="mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-pill text-[9px] font-semibold bg-success text-accent-ink leading-none">
                  <Sparkles className="w-2.5 h-2.5" />
                  Max
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
