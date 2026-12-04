"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  actionHref?: string;
  onAction?: () => void;
  accentBg?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  accentBg = "bg-[#E8F0FE] text-[#4285F4]",
}: EmptyStateProps) {
  return (
    <div className="fit-card p-8 sm:p-10 text-center flex flex-col items-center justify-center max-w-xl mx-auto">
      <div
        className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${accentBg}`}
      >
        {icon}
      </div>
      <h2 className="text-lg font-bold text-[#202124]">{title}</h2>
      <p className="text-sm text-[#70757A] mt-2 leading-relaxed max-w-md">
        {description}
      </p>
      {actionHref ? (
        <Link
          href={actionHref}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4285F4] text-white text-sm font-semibold hover:bg-[#3367D6] transition-colors shadow-sm"
        >
          {actionLabel}
          <ArrowRight className="w-4 h-4" />
        </Link>
      ) : onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4285F4] text-white text-sm font-semibold hover:bg-[#3367D6] transition-colors shadow-sm cursor-pointer"
        >
          {actionLabel}
          <ArrowRight className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  );
}
