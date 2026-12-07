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
  const barStyle =
    accent === "physique"
      ? { backgroundColor: "var(--color-success)" }
      : { backgroundColor: "var(--color-accent)" };

  return (
    <section className="fit-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-medium bg-paper-3 border border-rule text-ink">
            <Sparkles className="w-3.5 h-3.5 text-ink-2" />
            Hybrid Vision AI Assessment
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted">Visual score</span>
          <span className="figure-kiln text-base text-ink">
            {review.visualScore.toFixed(2)}/100
          </span>
          {review.blendedDelta !== 0 && (
            <span
              className={`px-2 py-0.5 rounded-pill bg-paper border border-rule text-[11px] font-medium tabular-nums ${
                review.blendedDelta > 0 ? "text-success" : "text-ink-2"
              }`}
            >
              {review.blendedDelta > 0 ? "+" : ""}
              {review.blendedDelta.toFixed(2)} pts blend
            </span>
          )}
        </div>
      </div>

      <p className="text-sm leading-relaxed text-ink-2">{review.summary}</p>

      {review.subScores.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {review.subScores.map((item) => (
            <div
              key={item.label}
              className="rounded-well p-3.5 bg-paper border border-rule space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink">
                  {item.label}
                </span>
                <span className="figure-kiln text-sm text-ink">
                  {item.score.toFixed(1)}
                </span>
              </div>
              <div className="h-1.5 rounded-pill bg-paper-3 overflow-hidden">
                <div
                  className="h-full rounded-pill"
                  style={{
                    ...barStyle,
                    width: `${Math.max(4, Math.min(100, item.score))}%`,
                  }}
                />
              </div>
              {item.note && (
                <p className="text-xs text-muted leading-snug">{item.note}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {(review.strengths.length > 0 || review.improvements.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {review.strengths.length > 0 && (
            <div className="rounded-well p-4 bg-paper border border-rule space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-success">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Visual Strengths
              </div>
              <ul className="space-y-1.5 text-xs text-ink-2">
                {review.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-success mt-0.5">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {review.improvements.length > 0 && (
            <div className="rounded-well p-4 bg-paper border border-rule space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <TrendingUp className="w-3.5 h-3.5 text-ink-2" />
                Highest-Impact Visual Upgrades
              </div>
              <ul className="space-y-1.5 text-xs text-ink-2">
                {review.improvements.map((imp, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-muted mt-0.5">•</span>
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
