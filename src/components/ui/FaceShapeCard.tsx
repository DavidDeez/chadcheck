"use client";

import React, { useMemo } from "react";
import { Glasses, Scissors, Sparkles, XCircle } from "lucide-react";
import type { FacialScanResult, UserGender } from "@/types";
import { classifyFaceShape } from "@/lib/cv/faceShape";

interface FaceShapeCardProps {
  scan: FacialScanResult;
  gender?: UserGender;
}

export function FaceShapeCard({ scan, gender = "male" }: FaceShapeCardProps) {
  const guide = useMemo(() => classifyFaceShape(scan, gender), [scan, gender]);

  return (
    <section className="fit-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-paper-3 border border-rule text-xs font-medium text-ink-2">
            <Sparkles className="w-3 h-3" />
            Face Shape & Style Match
          </span>
          <h2 className="font-display text-xl sm:text-2xl text-ink mt-1.5">
            {guide.shape} Face Shape
          </h2>
        </div>
        <span className="px-3 py-1 rounded-pill bg-paper border border-rule text-xs font-medium text-ink-2 self-start sm:self-auto">
          {gender === "female" ? "Female Style Guide" : "Male Style Guide"}
        </span>
      </div>

      <p className="text-sm text-ink-2 leading-relaxed">{guide.tagline}</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-well bg-paper border border-rule p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Scissors className="w-3.5 h-3.5 text-[var(--heat-4)]" />
            Best Haircuts
          </div>
          <ul className="space-y-1.5 text-xs text-ink-2">
            {guide.haircuts.map((h) => (
              <li key={h} className="flex items-start gap-2">
                <span className="text-[var(--heat-4)] mt-0.5">•</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-well bg-paper border border-rule p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Sparkles className="w-3.5 h-3.5 text-success" />
            {guide.framingLabel}
          </div>
          <ul className="space-y-1.5 text-xs text-ink-2">
            {guide.framingTips.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="text-success mt-0.5">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-well bg-paper border border-rule p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Glasses className="w-3.5 h-3.5 text-[var(--heat-5)]" />
            Best Glasses Frames
          </div>
          <div className="flex flex-wrap gap-1.5">
            {guide.glasses.map((g) => (
              <span
                key={g}
                className="px-2.5 py-1 rounded-pill bg-paper-2 border border-rule text-xs text-ink-2"
              >
                {g}
              </span>
            ))}
          </div>
          <div className="pt-1.5 border-t border-rule flex items-start gap-1.5 text-[11px] text-muted">
            <XCircle className="w-3.5 h-3.5 text-error shrink-0 mt-0.5" />
            <span>Skip: {guide.avoid}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
