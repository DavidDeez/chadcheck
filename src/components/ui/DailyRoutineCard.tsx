"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Flame, ListChecks } from "lucide-react";
import type {
  FacialScanResult,
  PhysiqueScanResult,
  UserGender,
} from "@/types";

interface HabitItem {
  id: string;
  label: string;
  reason: string;
}

interface StoredRoutineState {
  /** YYYY-MM-DD -> array of completed habit IDs */
  days: Record<string, string[]>;
}

interface DailyRoutineCardProps {
  accountId: string;
  gender?: UserGender;
  facialScan: FacialScanResult | null;
  physiqueScan: PhysiqueScanResult | null;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function computeStreak(days: Record<string, string[]>): number {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(cursor.getDate()).padStart(2, "0")}`;
    const completed = days[key] ?? [];
    if (completed.length > 0) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Today not started yet — check if yesterday kept the streak alive
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function DailyRoutineCard({
  accountId,
  gender = "male",
  facialScan,
  physiqueScan,
}: DailyRoutineCardProps) {
  const isFemale = gender === "female";
  const storageKey = `chadcheck_routine_${accountId || "local"}`;
  const [state, setState] = useState<StoredRoutineState>({ days: {} });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredRoutineState;
        if (parsed && typeof parsed.days === "object") {
          setState(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  const habits = useMemo<HabitItem[]>(() => {
    const list: HabitItem[] = [];

    // 1. Always-valuable skincare & facial de-puffing habit
    list.push({
      id: "skincare_spf",
      label: isFemale
        ? "AM cleanser, moisturizer & SPF 30+"
        : "Morning cleanser, moisturizer & SPF 30+",
      reason: "Boosts skin clarity & visual presentation",
    });

    // 2. Hydration & de-bloating
    list.push({
      id: "hydration_debloat",
      label: "2.5L+ water & low-sodium evening meal",
      reason: "Sharpens cheekbone & jawline definition",
    });

    // 3. Posture habit (prioritized if posture score < 82 or no physique scan)
    const postureScore = physiqueScan?.scores.posture ?? 75;
    if (postureScore < 85) {
      list.push({
        id: "posture_tucks",
        label: "3 min chin tucks & wall posture reset",
        reason: "Improves side-profile jawline & upright presence",
      });
    }

    // 4. Gender-calibrated physique habit
    list.push({
      id: "physique_focus",
      label: isFemale
        ? "Glute, core & posture mobility session (or 8k+ steps)"
        : "Lateral delts, back width & core session (or 8k+ steps)",
      reason: isFemale
        ? "Builds hourglass waist-to-hip balance & tone"
        : "Builds shoulder-to-waist V-taper & leanness",
    });

    // 5. Sleep & recovery (tailored to facial symmetry/eyes)
    const hasLowEyeOrSym =
      facialScan &&
      (facialScan.scores.facialSymmetry < 82 ||
        (facialScan.metrics.find((m) => m.id === "canthal_tilt")
          ?.normalizedScore ?? 85) < 80);
    list.push({
      id: "sleep_back",
      label: hasLowEyeOrSym
        ? "7.5h+ sleep (back-sleeping + cool eye refresh)"
        : "7.5h+ quality sleep for skin & eye alertness",
      reason: "Reduces under-eye fatigue & morning puffiness",
    });

    return list.slice(0, 5);
  }, [facialScan, physiqueScan, isFemale]);

  const today = todayKey();
  const completedToday = state.days[today] ?? [];
  const doneCount = habits.filter((h) => completedToday.includes(h.id)).length;
  const pct = Math.round((doneCount / Math.max(1, habits.length)) * 100);
  const streak = useMemo(() => computeStreak(state.days), [state.days]);

  const toggleHabit = (id: string) => {
    setState((prev) => {
      const current = prev.days[today] ?? [];
      const nextToday = current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
      const next: StoredRoutineState = {
        days: {
          ...prev.days,
          [today]: nextToday,
        },
      };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  };

  return (
    <section className="fit-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-well bg-paper border border-rule text-ink flex items-center justify-center shrink-0">
            <ListChecks className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl text-ink">
              Daily Glow-Up Routine
            </h2>
            <p className="text-xs text-muted">
              Auto-built from your scan priorities
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-paper border border-rule text-xs font-medium text-ink tabular-nums">
            <Flame className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            {streak} day{streak === 1 ? "" : "s"} streak
          </span>
          <span className="px-2.5 py-1 rounded-pill bg-paper-3 border border-rule text-xs font-medium text-ink-2 tabular-nums">
            {doneCount}/{habits.length}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-pill bg-paper-3 overflow-hidden">
        <div
          className="h-full rounded-pill bg-accent transition-transform duration-300 origin-left"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Interactive Habit Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {habits.map((h) => {
          const checked = completedToday.includes(h.id);
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => toggleHabit(h.id)}
              className={`flex items-start gap-3 p-3 rounded-well border text-left transition-colors cursor-pointer ${
                checked
                  ? "bg-paper-3 border-success/40"
                  : "bg-paper border-rule hover:bg-paper-3"
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                  checked
                    ? "bg-success border-success text-accent-ink"
                    : "border-rule bg-paper-2"
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div
                  className={`text-xs font-medium leading-snug ${
                    checked ? "line-through text-muted" : "text-ink"
                  }`}
                >
                  {h.label}
                </div>
                <div className="text-[11px] text-muted mt-0.5">{h.reason}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
