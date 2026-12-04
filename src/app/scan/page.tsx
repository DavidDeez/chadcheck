"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Activity, ScanFace } from "lucide-react";
import { FacialScanner } from "@/components/scanner/FacialScanner";
import { PhysiqueScanner } from "@/components/scanner/PhysiqueScanner";

function ScanCentreInner() {
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "physique" ? "physique" : "facial";
  const [mode, setMode] = useState<"facial" | "physique">(initialMode);

  useEffect(() => {
    const q = searchParams.get("mode");
    if (q === "physique" || q === "facial") {
      setMode(q);
    }
  }, [searchParams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
            Scan Centre
          </h1>
          <p className="text-sm text-[#5F6368] mt-0.5">
            Real-time in-browser computer vision powered by MediaPipe WASM.
          </p>
        </div>

        {/* Mode Pill Switcher */}
        <div className="inline-flex p-1 rounded-full bg-white border border-[#E8EAED] shadow-2xs self-start">
          <button
            type="button"
            onClick={() => setMode("facial")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === "facial"
                ? "bg-[#4285F4] text-white shadow-xs"
                : "text-[#5F6368] hover:text-[#202124]"
            }`}
          >
            <ScanFace className="w-4 h-4" />
            Facial Scan (7 Angles)
          </button>
          <button
            type="button"
            onClick={() => setMode("physique")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === "physique"
                ? "bg-[#34A853] text-white shadow-xs"
                : "text-[#5F6368] hover:text-[#202124]"
            }`}
          >
            <Activity className="w-4 h-4" />
            Physique Scan (3 Poses)
          </button>
        </div>
      </div>

      {mode === "facial" ? <FacialScanner /> : <PhysiqueScanner />}
    </div>
  );
}

export default function ScanCentrePage() {
  return (
    <Suspense
      fallback={
        <div className="fit-card p-10 text-center text-sm text-[#70757A]">
          Loading Scan Centre...
        </div>
      }
    >
      <ScanCentreInner />
    </Suspense>
  );
}
