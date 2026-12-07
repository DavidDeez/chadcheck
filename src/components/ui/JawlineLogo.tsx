"use client";

import React, { useId } from "react";

interface JawlineLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom geometric razor-sharp jawline emblem for ChadCheck.
 * Uses unique per-instance gradient IDs via useId() so hidden responsive
 * containers (e.g. desktop sidebar on mobile) never break SVG gradient fills.
 */
export function JawlineLogo({ size = 40, className = "" }: JawlineLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `ccJawBg-${uid}`;
  const edgeId = `ccJawEdge-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ChadCheck Sharp Jawline Logo"
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6B3E26" />
          <stop offset="55%" stopColor="#462617" />
          <stop offset="100%" stopColor="#26140C" />
        </linearGradient>
        <linearGradient
          id={edgeId}
          x1="16"
          y1="14"
          x2="48"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FAF0D7" />
          <stop offset="100%" stopColor="#E6C99E" />
        </linearGradient>
      </defs>

      {/* Rounded square emblem container */}
      <rect
        width="64"
        height="64"
        rx="18"
        fill={`url(#${bgId})`}
        stroke="#8C5A3C"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />

      {/* Subtle architectural brow/cheek facet */}
      <path
        d="M15 20L24 15H40L49 20L46 37L36 50H28L18 37L15 20Z"
        fill="rgba(250,240,215,0.10)"
      />

      {/* Razor-sharp chiseled jawline & cheekbone V-contour */}
      <path
        d="M14 21L17.5 39.5L28.5 51.5H35.5L46.5 39.5L50 21"
        stroke={`url(#${edgeId})`}
        strokeWidth="4.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />

      {/* Sharp inner gonial & zygomatic highlight lines */}
      <path
        d="M21 26L25 38L32 45.5L39 38L43 26"
        stroke="rgba(250,240,215,0.52)"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />

      {/* Minimalist CV landmark nodes on sharp jaw corners & chin */}
      <circle
        cx="17.5"
        cy="39.5"
        r="2.7"
        fill="#E88C34"
        stroke="#FAF0D7"
        strokeWidth="1.4"
      />
      <circle
        cx="46.5"
        cy="39.5"
        r="2.7"
        fill="#E88C34"
        stroke="#FAF0D7"
        strokeWidth="1.4"
      />
      <circle
        cx="32"
        cy="51.5"
        r="2.7"
        fill="#F4BE62"
        stroke="#FAF0D7"
        strokeWidth="1.4"
      />
    </svg>
  );
}
