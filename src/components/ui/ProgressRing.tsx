"use client";

import React from "react";

interface ProgressRingProps {
  value: number; // 0-100
  size?: number;
  strokeWidth?: number;
  color: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  centerContent?: React.ReactNode;
}

export function ProgressRing({
  value,
  size = 120,
  strokeWidth = 10,
  color,
  trackColor = "var(--color-paper-3)",
  label,
  sublabel,
  centerContent,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="fit-ring-progress"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        {centerContent ?? (
          <>
            <span className="text-lg font-bold tracking-tight text-[#202124] leading-none tabular-nums">
              {label ?? clamped.toFixed(2)}
            </span>
            {sublabel && (
              <span className="text-[10px] font-medium text-[#70757A] mt-1 leading-tight">
                {sublabel}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface ConcentricFitRingsProps {
  overall: number;
  facial: number | null;
  physique: number | null;
  posture: number | null;
  size?: number;
}

/**
 * Signature Google Fit-inspired concentric multi-ring visualization:
 * Outer Purple = Overall Profile
 * Second Blue  = Facial Analysis
 * Third Green  = Physique Analysis
 * Inner Orange = Posture
 */
export function ConcentricFitRings({
  overall,
  facial,
  physique,
  posture,
  size = 216,
}: ConcentricFitRingsProps) {
  const center = size / 2;
  const rings = [
    { value: overall, r: size * 0.44, stroke: 11, color: "var(--color-accent)", track: "var(--color-paper-3)" },
    { value: facial ?? 0, r: size * 0.365, stroke: 10, color: "var(--heat-4)", track: "var(--color-paper-3)" },
    { value: physique ?? 0, r: size * 0.295, stroke: 10, color: "var(--color-success)", track: "var(--color-paper-3)" },
    { value: posture ?? 0, r: size * 0.225, stroke: 9, color: "var(--heat-5)", track: "var(--color-paper-3)" },
  ];

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        {rings.map((ring, idx) => {
          const c = 2 * Math.PI * ring.r;
          const pct = Math.max(0, Math.min(100, ring.value));
          const offset = c - (pct / 100) * c;
          return (
            <g key={idx}>
              <circle
                cx={center}
                cy={center}
                r={ring.r}
                fill="none"
                stroke={ring.track}
                strokeWidth={ring.stroke}
              />
              {pct > 0 && (
                <circle
                  cx={center}
                  cy={center}
                  r={ring.r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth={ring.stroke}
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={offset}
                  className="fit-ring-progress"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[26px] font-extrabold tracking-tight text-[#202124] leading-none tabular-nums">
          {overall > 0 ? overall.toFixed(2) : "—"}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#70757A] mt-1">
          / 100.00
        </span>
      </div>
    </div>
  );
}
