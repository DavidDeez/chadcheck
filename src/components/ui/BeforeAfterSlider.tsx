"use client";

import React, { useState } from "react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel: string;
  afterLabel: string;
  beforeScore: number;
  afterScore: number;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel,
  afterLabel,
  beforeScore,
  afterScore,
}: BeforeAfterSliderProps) {
  const [splitPct, setSplitPct] = useState(50);
  const delta = afterScore - beforeScore;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink">
          Visual Before / After Slider
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-pill bg-paper border border-rule font-medium tabular-nums ${
            delta >= 0 ? "text-success" : "text-error"
          }`}
        >
          {delta >= 0 ? "+" : ""}
          {delta.toFixed(2)} pts change
        </span>
      </div>

      <div className="relative w-full max-w-md mx-auto aspect-square rounded-well overflow-hidden border border-rule bg-paper select-none">
        {/* After image (full layer) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterSrc}
          alt="Current scan"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Before image (clipped left layer) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeSrc}
            alt="Baseline scan"
            className="absolute inset-0 w-full h-full object-cover"
          />
        </div>

        {/* Vertical divider handle */}
        <div
          className="absolute inset-y-0 w-0.5 bg-accent pointer-events-none"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-pill bg-accent text-accent-ink flex items-center justify-center text-xs font-bold shadow-md">
            ↔
          </div>
        </div>

        {/* Corner score pills */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-pill bg-paper/85 border border-rule text-[11px] font-medium text-ink tabular-nums">
          {beforeLabel} · {beforeScore.toFixed(2)}
        </div>
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-pill bg-paper/85 border border-rule text-[11px] font-medium text-ink tabular-nums">
          {afterLabel} · {afterScore.toFixed(2)}
        </div>

        {/* Accessible range input overlaid for smooth touch + mouse drag */}
        <input
          type="range"
          min={5}
          max={95}
          value={splitPct}
          onChange={(e) => setSplitPct(Number(e.target.value))}
          aria-label="Slide to compare before and after scan"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
    </div>
  );
}
