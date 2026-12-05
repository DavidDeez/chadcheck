"use client";

import React from "react";
import { CheckCircle2, Sparkles, TrendingUp } from "lucide-react";
import type { VisionAIReview } from "@/types";

interface VisionReviewCardProps {
  review: VisionAIReview;
  accent?: "facial" | "physique";
}

export function VisionReviewCard({
  review,
  accent = "facial",
}: VisionReviewCardProps) {
  const accentColor = accent === "physique" ? "#34D399" : "#60A5FA";
  const pillBg =
    accent === "physique"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : "bg-blue-500/15 text-blue-300 border-blue-500/30";
  const barBg =
    accent === "physique"
      ? "bg-gradient-to-r from-emerald-500 to-teal-400"
      : "bg-gradient-to-r from-blue-500 to-indigo-400";

  return (
    <section className="fit-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${pillBg}`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hybrid Vision AI Assessment
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#9AA0A6]">Visual Score:</span>
          <span
            className="font-bold text-sm tabular-nums"
            style={{ color: accentColor }}
          >
            {review.visualScore.toFixed(2)}/100
          </span>
          {review.blendedDelta !== 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                review.blendedDelta > 0
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {review.blendedDelta > 0 ? "+" : ""}
              {review.blendedDelta.toFixed(2)} pts blend
            </span>
          )}
        </div>
      </div>

      <p className="text-sm leading-relaxed text-[#D1D5DB]">{review.summary}</p>

      {review.subScores.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {review.subScores.map((item) => (
            <div
              key={item.label}
              className="rounded-xl p-3.5 bg-white/[0.03] border border-white/[0.07] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {item.label}
                </span>
                <span
                  className="text-xs font-bold tabular-nums"
                  style={{ color: accentColor }}
                >
                  {item.score.toFixed(1)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barBg}`}
                  style={{ width: `${Math.max(4, Math.min(100, item.score))}%` }}
                />
              </div>
              {item.note && (
                <p className="text-[11px] text-[#9AA0A6] leading-snug">
                  {item.note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {(review.strengths.length > 0 || review.improvements.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {review.strengths.length > 0 && (
            <div className="rounded-xl p-4 bg-emerald-500/[0.06] border border-emerald-500/20 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Visual Strengths
              </div>
              <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                {review.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {review.improvements.length > 0 && (
            <div className="rounded-xl p-4 bg-blue-500/[0.06] border border-blue-500/20 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                <TrendingUp className="w-3.5 h-3.5" />
                Highest-Impact Visual Upgrades
              </div>
              <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                {review.improvements.map((imp, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    <span>{imp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
