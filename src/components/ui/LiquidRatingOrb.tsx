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
    waveFrontStart: "#F4C97A",
    waveFrontEnd: "#D47A2E",
    waveBack: "rgba(244, 201, 122, 0.30)",
    ring: "#F4C97A",
    track: "#26201C",
    glow: "rgba(244, 201, 122, 0.24)",
    pillBg: "rgba(244, 201, 122, 0.14)",
    pillText: "#F5EAD8",
  },
  physique: {
    waveFrontStart: "#7EC297",
    waveFrontEnd: "#468960",
    waveBack: "rgba(126, 194, 151, 0.28)",
    ring: "#7EC297",
    track: "#1F2621",
    glow: "rgba(126, 194, 151, 0.22)",
    pillBg: "rgba(126, 194, 151, 0.14)",
    pillText: "#D8F0E0",
  },
  posture: {
    waveFrontStart: "#E39B6B",
    waveFrontEnd: "#A44E32",
    waveBack: "rgba(227, 155, 107, 0.28)",
    ring: "#E39B6B",
    track: "#26201D",
    glow: "rgba(227, 155, 107, 0.22)",
    pillBg: "rgba(227, 155, 107, 0.14)",
    pillText: "#F5EAD8",
  },
  full: {
    waveFrontStart: "#F19F44",
    waveFrontEnd: "#C45428",
    waveBack: "rgba(241, 159, 68, 0.30)",
    ring: "#F19F44",
    track: "#26201C",
    glow: "rgba(241, 159, 68, 0.28)",
    pillBg: "rgba(241, 159, 68, 0.15)",
    pillText: "#FAF0D7",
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
              <stop offset="0%" stopColor="rgba(250,240,215,0.28)" />
              <stop offset="55%" stopColor="rgba(250,240,215,0.05)" />
              <stop offset="100%" stopColor="rgba(27,18,13,0.08)" />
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

          {/* Inner orb dark espresso glass background */}
          <circle
            cx="100"
            cy="100"
            r={innerR}
            fill="#1B120D"
            stroke="#3B281D"
            strokeWidth="1.5"
          />

          {/* Perpetually moving, sloshing & bubbling dual-layer liquid waves clipped inside orb */}
          <g clipPath={`url(#orbClip-${uid})`}>
            <g className="cc-liquid-slosh keep-motion">
              <g
                style={{
                  transform: `translateY(${liquidTopY}px)`,
                  transition: "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                {/* Back translucent wave moving right */}
                <g className="cc-wave-back keep-motion">
                  <path
                    d="M 0 6 Q 40 -7 80 6 T 160 6 T 240 6 T 320 6 T 400 6 L 400 220 L 0 220 Z"
                    fill={
                      previewPotential
                        ? "rgba(126, 194, 151, 0.34)"
                        : palette.waveBack
                    }
                  />
                </g>

                {/* Front primary gradient wave moving left */}
                <g className="cc-wave-front keep-motion">
                  <path
                    d="M 0 8 Q 40 20 80 8 T 160 8 T 240 8 T 320 8 T 400 8 L 400 220 L 0 220 Z"
                    fill={`url(#waveGrad-${uid})`}
                  />
                </g>

                {/* Continuously rising effervescent bubbles inside the molten liquid */}
                {hasData && clamped > 14 && (
                  <>
                    <circle
                      cx="64"
                      cy="46"
                      r="3.4"
                      fill="rgba(250,240,215,0.65)"
                      className="cc-bubble-1 keep-motion"
                    />
                    <circle
                      cx="124"
                      cy="58"
                      r="2.6"
                      fill="rgba(250,240,215,0.58)"
                      className="cc-bubble-2 keep-motion"
                    />
                    <circle
                      cx="94"
                      cy="72"
                      r="3.1"
                      fill="rgba(250,240,215,0.55)"
                      className="cc-bubble-3 keep-motion"
                    />
                    <circle
                      cx="78"
                      cy="84"
                      r="2.2"
                      fill="rgba(250,240,215,0.62)"
                      className="cc-bubble-4 keep-motion"
                    />
                    <circle
                      cx="112"
                      cy="42"
                      r="2.8"
                      fill="rgba(250,240,215,0.52)"
                      className="cc-bubble-5 keep-motion"
                    />
                    <circle
                      cx="136"
                      cy="78"
                      r="2.1"
                      fill="rgba(250,240,215,0.56)"
                      className="cc-bubble-6 keep-motion"
                    />
                  </>
                )}
              </g>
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
            className={`font-display font-extrabold tracking-tight leading-none tabular-nums text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] ${
              size >= 190 ? "text-[32px]" : size >= 150 ? "text-2xl" : "text-xl"
            }`}
          >
            {hasData ? clamped.toFixed(2) : "—"}
          </span>

          <span className="text-[10px] font-bold uppercase tracking-wider mt-1 text-slate-200/90">
            {subtitle ?? "/ 100.00"}
          </span>

          {hasData && activeTier && size >= 165 && (
            <span className="mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold max-w-[136px] truncate bg-[#0B0F17]/75 text-white border border-white/15 backdrop-blur-xs">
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
