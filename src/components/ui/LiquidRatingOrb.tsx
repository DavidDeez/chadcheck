"use client";

import React, { useId, useState } from "react";
import { Sparkles } from "lucide-react";

export type LiquidTheme = "facial" | "physique" | "full" | "posture";

const THEMES: Record<
  LiquidTheme,
  {
    waveFrontStart: string;
    waveFrontEnd: string;
    waveBack: string;
    ring: string;
    track: string;
    glow: string;
    pillBg: string;
    pillText: string;
  }
> = {
  facial: {
    waveFrontStart: "#4285F4",
    waveFrontEnd: "#1A73E8",
    waveBack: "rgba(66, 133, 244, 0.38)",
    ring: "#4285F4",
    track: "#E8F0FE",
    glow: "rgba(66, 133, 244, 0.22)",
    pillBg: "#E8F0FE",
    pillText: "#1A73E8",
  },
  physique: {
    waveFrontStart: "#34A853",
    waveFrontEnd: "#0F9D58",
    waveBack: "rgba(52, 168, 83, 0.38)",
    ring: "#34A853",
    track: "#E6F4EA",
    glow: "rgba(52, 168, 83, 0.22)",
    pillBg: "#E6F4EA",
    pillText: "#137333",
  },
  posture: {
    waveFrontStart: "#FB923C",
    waveFrontEnd: "#EA580C",
    waveBack: "rgba(249, 115, 22, 0.36)",
    ring: "#F97316",
    track: "#FEF3E6",
    glow: "rgba(249, 115, 22, 0.22)",
    pillBg: "#FEF3E6",
    pillText: "#D95D0B",
  },
  full: {
    waveFrontStart: "#7C3AED",
    waveFrontEnd: "#4285F4",
    waveBack: "rgba(142, 36, 170, 0.34)",
    ring: "#8E24AA",
    track: "#F3E8FD",
    glow: "rgba(142, 36, 170, 0.24)",
    pillBg: "#F3E8FD",
    pillText: "#8E24AA",
  },
};

interface LiquidRatingOrbProps {
  /** Current rating (0.00 - 100.00) */
  score: number;
  /** Optional mathematical potential rating (0.00 - 100.00) */
  potentialScore?: number;
  /** Whether a real scan exists */
  hasData: boolean;
  /** Current tier label */
  tierLabel?: string;
  /** Potential tier label */
  potentialTierLabel?: string;
  theme?: LiquidTheme;
  size?: number;
  /** Allow clicking the orb or toggle pill to preview Potential liquid fill */
  interactive?: boolean;
  subtitle?: string;
}

/**
 * Perpetually animated, fluid dual-wave liquid rating orb with concentric
 * glowing progress ring and interactive Current vs Potential liquid fill preview.
 */
export function LiquidRatingOrb({
  score,
  potentialScore,
  hasData,
  tierLabel,
  potentialTierLabel,
  theme = "full",
  size = 216,
  interactive = true,
  subtitle,
}: LiquidRatingOrbProps) {
  const uid = useId().replace(/:/g, "");
  const [previewPotential, setPreviewPotential] = useState(false);

  const palette = THEMES[theme];
  const canTogglePotential =
    interactive &&
    hasData &&
    typeof potentialScore === "number" &&
    potentialScore > score + 0.05;

  const activeScore =
    previewPotential && canTogglePotential && typeof potentialScore === "number"
      ? potentialScore
      : hasData
        ? score
        : 0;

  const clamped = Math.max(0, Math.min(100, activeScore));
  const activeTier =
    previewPotential && potentialTierLabel ? potentialTierLabel : tierLabel;

  // Inner circle geometry inside a 200x200 normalized SVG viewBox
  const outerR = 90;
  const innerR = 76;
  const circumference = 2 * Math.PI * outerR;
  const strokeOffset = circumference - (clamped / 100) * circumference;

  // Potential ghost ring marker
  const potClamped =
    hasData && typeof potentialScore === "number"
      ? Math.max(0, Math.min(100, potentialScore))
      : 0;
  const potOffset = circumference - (potClamped / 100) * circumference;

  // Liquid vertical level inside the inner orb (top = 24, bottom = 176)
  // At 0% -> y = 178 (just below orb); at 100% -> y = 20 (fills orb)
  const liquidTopY = 178 - (clamped / 100) * 156;

  // Determine crisp text contrast depending on how high the liquid reaches
  const highFill = clamped >= 54;

  return (
    <div className="inline-flex flex-col items-center gap-2.5 shrink-0 select-none">
      <div
        role={canTogglePotential ? "button" : undefined}
        tabIndex={canTogglePotential ? 0 : undefined}
        onClick={() => {
          if (canTogglePotential) setPreviewPotential((v) => !v);
        }}
        onKeyDown={(e) => {
          if (canTogglePotential && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setPreviewPotential((v) => !v);
          }
        }}
        title={
          canTogglePotential
            ? "Click to smoothly toggle between Current Rating and Potential Ceiling"
            : undefined
        }
        className={`relative inline-flex items-center justify-center rounded-full transition-transform duration-300 ${
          canTogglePotential ? "cursor-pointer hover:scale-[1.02]" : ""
        }`}
        style={{
          width: size,
          height: size,
          filter: hasData ? `drop-shadow(0 8px 20px ${palette.glow})` : undefined,
        }}
      >
        <svg viewBox="0 0 200 200" width={size} height={size} className="overflow-visible">
          <defs>
            <clipPath id={`orbClip-${uid}`}>
              <circle cx="100" cy="100" r={innerR} />
            </clipPath>

            <linearGradient id={`waveGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={previewPotential ? "#34A853" : palette.waveFrontStart}
              />
              <stop
                offset="100%"
                stopColor={previewPotential ? "#0F9D58" : palette.waveFrontEnd}
              />
            </linearGradient>

            <linearGradient id={`shimmerGrad-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={palette.ring} stopOpacity="0.95" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.4" />
              <stop offset="100%" stopColor={palette.ring} stopOpacity="0.1" />
            </linearGradient>

            <radialGradient id={`glassShine-${uid}`} cx="35%" cy="24%" r="65%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="100%" stopColor="rgba(15,23,42,0.04)" />
            </radialGradient>
          </defs>

          {/* Outer track circle */}
          <circle
            cx="100"
            cy="100"
            r={outerR}
            fill="none"
            stroke={palette.track}
            strokeWidth="10"
          />

          {/* Subtle perpetually rotating halo arc */}
          {hasData && (
            <circle
              cx="100"
              cy="100"
              r={outerR + 6}
              fill="none"
              stroke={`url(#shimmerGrad-${uid})`}
              strokeWidth="2"
              strokeDasharray="55 180 28 300"
              strokeLinecap="round"
              className="cc-orb-shimmer"
            />
          )}

          {/* Potential dashed ghost arc on outer ring */}
          {hasData && potClamped > clamped && !previewPotential && (
            <circle
              cx="100"
              cy="100"
              r={outerR}
              fill="none"
              stroke="#34A853"
              strokeOpacity="0.38"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={potOffset}
              transform="rotate(-90 100 100)"
              className="fit-ring-progress"
            />
          )}

          {/* Active outer progress ring */}
          {hasData && (
            <circle
              cx="100"
              cy="100"
              r={outerR}
              fill="none"
              stroke={previewPotential ? "#34A853" : palette.ring}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              transform="rotate(-90 100 100)"
              className="fit-ring-progress"
            />
          )}

          {/* Inner orb background */}
          <circle
            cx="100"
            cy="100"
            r={innerR}
            fill="#FFFFFF"
            stroke="#E8EAED"
            strokeWidth="1.5"
          />

          {/* Perpetually moving dual-layer liquid waves clipped inside orb */}
          <g clipPath={`url(#orbClip-${uid})`}>
            <g
              style={{
                transform: `translateY(${liquidTopY}px)`,
                transition: "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* Back translucent wave moving right */}
              <g className="cc-wave-back">
                <path
                  d="M 0 6 Q 40 -7 80 6 T 160 6 T 240 6 T 320 6 T 400 6 L 400 220 L 0 220 Z"
                  fill={
                    previewPotential
                      ? "rgba(52, 168, 83, 0.34)"
                      : palette.waveBack
                  }
                />
              </g>

              {/* Front primary gradient wave moving left */}
              <g className="cc-wave-front">
                <path
                  d="M 0 8 Q 40 20 80 8 T 160 8 T 240 8 T 320 8 T 400 8 L 400 220 L 0 220 Z"
                  fill={`url(#waveGrad-${uid})`}
                />
              </g>

              {/* Subtle rising micro-bubbles inside the liquid */}
              {hasData && clamped > 18 && (
                <>
                  <circle
                    cx="68"
                    cy="56"
                    r="3.2"
                    fill="rgba(255,255,255,0.55)"
                    className="cc-bubble-1"
                  />
                  <circle
                    cx="118"
                    cy="70"
                    r="2.4"
                    fill="rgba(255,255,255,0.5)"
                    className="cc-bubble-2"
                  />
                  <circle
                    cx="92"
                    cy="84"
                    r="2.8"
                    fill="rgba(255,255,255,0.45)"
                    className="cc-bubble-3"
                  />
                </>
              )}
            </g>

            {/* Glass reflection highlight */}
            <circle cx="100" cy="100" r={innerR} fill={`url(#glassShine-${uid})`} />
          </g>
        </svg>

        {/* Center Readout Overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          {previewPotential && canTogglePotential && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 text-[#137333] text-[9px] font-extrabold uppercase tracking-wider mb-1 shadow-2xs">
              <Sparkles className="w-2.5 h-2.5" />
              Potential
            </span>
          )}

          <span
            className={`font-extrabold tracking-tight leading-none tabular-nums transition-colors duration-300 ${
              size >= 190 ? "text-[30px]" : size >= 150 ? "text-2xl" : "text-xl"
            } ${highFill ? "text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.28)]" : "text-[#202124]"}`}
          >
            {hasData ? clamped.toFixed(2) : "—"}
          </span>

          <span
            className={`text-[10px] font-bold uppercase tracking-wider mt-1 transition-colors duration-300 ${
              highFill ? "text-white/90" : "text-[#70757A]"
            }`}
          >
            {subtitle ?? "/ 100.00"}
          </span>

          {hasData && activeTier && size >= 165 && (
            <span
              className={`mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold max-w-[136px] truncate shadow-2xs ${
                highFill
                  ? "bg-white/92 text-[#202124]"
                  : "bg-[#F1F3F4] text-[#202124]"
              }`}
            >
              {activeTier}
            </span>
          )}
        </div>
      </div>

      {/* Interactive Current vs Potential Toggle Pill */}
      {canTogglePotential && (
        <div className="inline-flex p-0.5 rounded-full bg-[#F1F3F4] border border-[#E8EAED] text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setPreviewPotential(false)}
            className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
              !previewPotential
                ? "bg-white text-[#202124] shadow-2xs"
                : "text-[#5F6368] hover:text-[#202124]"
            }`}
          >
            Now {score.toFixed(2)}
          </button>
          <button
            type="button"
            onClick={() => setPreviewPotential(true)}
            className={`px-3 py-1 rounded-full transition-all cursor-pointer inline-flex items-center gap-1 ${
              previewPotential
                ? "bg-[#34A853] text-white shadow-2xs"
                : "text-[#137333] hover:text-[#0F9D58]"
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Max {potentialScore?.toFixed(2)}
          </button>
        </div>
      )}
    </div>
  );
}
