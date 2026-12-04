"use client";

import React, { useState } from "react";
import { Ruler, ShieldCheck, User, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { UserProfile } from "@/types";
import { JawlineLogo } from "@/components/ui/JawlineLogo";

export function OnboardingModal() {
  const { onboardingOpen, setOnboardingOpen, profile, updateProfile, addManualMeasurement } =
    useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [age, setAge] = useState(profile?.age ? String(profile.age) : "25");
  const [heightCm, setHeightCm] = useState(
    profile?.heightCm ? String(profile.heightCm) : ""
  );
  const [weightKg, setWeightKg] = useState(
    profile?.weightKg ? String(profile.weightKg) : ""
  );
  const [shoulderCm, setShoulderCm] = useState(
    profile?.shoulderCircumferenceCm ? String(profile.shoulderCircumferenceCm) : ""
  );
  const [chestCm, setChestCm] = useState(
    profile?.chestCircumferenceCm ? String(profile.chestCircumferenceCm) : ""
  );
  const [waistCm, setWaistCm] = useState(
    profile?.waistCircumferenceCm ? String(profile.waistCircumferenceCm) : ""
  );
  const [armCm, setArmCm] = useState(
    profile?.armCircumferenceCm ? String(profile.armCircumferenceCm) : ""
  );
  const [armSpanCm, setArmSpanCm] = useState(
    profile?.armSpanCm ? String(profile.armSpanCm) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!onboardingOpen) return null;

  const parseOpt = (v: string): number | undefined => {
    const trimmed = v.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const name = displayName.trim();
    const ageNum = Number(age);
    const heightNum = Number(heightCm);

    if (!name) {
      setError("Please enter a display name or nickname.");
      return;
    }
    if (!Number.isFinite(ageNum) || ageNum < 13 || ageNum > 110) {
      setError("Please enter a valid age between 13 and 110.");
      return;
    }
    if (!Number.isFinite(heightNum) || heightNum < 120 || heightNum > 240) {
      setError(
        "Height in centimetres is required (120–240 cm). ChadCheck never guesses height from camera video."
      );
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const nextProfile: UserProfile = {
        id: profile?.id ?? "primary_local_user",
        displayName: name,
        age: Math.round(ageNum),
        heightCm: Math.round(heightNum * 10) / 10,
        weightKg: parseOpt(weightKg),
        shoulderCircumferenceCm: parseOpt(shoulderCm),
        chestCircumferenceCm: parseOpt(chestCm),
        waistCircumferenceCm: parseOpt(waistCm),
        armCircumferenceCm: parseOpt(armCm),
        armSpanCm: parseOpt(armSpanCm),
        createdAt: profile?.createdAt ?? now,
        updatedAt: now,
      };
      await updateProfile(nextProfile);
      await addManualMeasurement({
        id: `meas_${Date.now()}`,
        recordedAt: now,
        heightCm: nextProfile.heightCm,
        weightKg: nextProfile.weightKg,
        shoulderCircumferenceCm: nextProfile.shoulderCircumferenceCm,
        chestCircumferenceCm: nextProfile.chestCircumferenceCm,
        waistCircumferenceCm: nextProfile.waistCircumferenceCm,
        armCircumferenceCm: nextProfile.armCircumferenceCm,
        armSpanCm: nextProfile.armSpanCm,
        notes: "Initial onboarding baseline",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save local profile."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202124]/45 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-[#E8EAED] shadow-2xl w-full max-w-xl my-auto overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 bg-gradient-to-r from-[#EEF4FF] via-white to-[#ECFDF3] border-b border-[#E8EAED] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <JawlineLogo size={44} className="shrink-0 shadow-sm rounded-[14px]" />
            <div>
              <h2 className="text-lg font-bold text-[#202124]">
                Welcome to ChadCheck
              </h2>
              <p className="text-xs text-[#5F6368] mt-0.5">
                Create your 100% local profile to calibrate body-proportion ratios.
              </p>
            </div>
          </div>
          {profile && (
            <button
              type="button"
              onClick={() => setOnboardingOpen(false)}
              className="p-1.5 rounded-full text-[#70757A] hover:bg-[#F1F3F4] cursor-pointer"
              aria-label="Close onboarding"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Privacy Assurance */}
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#E6F4EA]/70 border border-[#CEEAD6] text-xs text-[#137333]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Privacy-first:</strong> Your profile, camera frames, and scan
              metrics stay strictly inside your browser (IndexedDB). Nothing is
              uploaded to external servers.
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#C5221F] font-medium">
              {error}
            </div>
          )}

          {/* Required Core Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4285F4]">
              <User className="w-3.5 h-3.5" />
              Required Profile Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Display name or nickname *
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Alex"
                  className="w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2.5 text-sm text-[#202124] focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Age (years) *
                </label>
                <input
                  type="number"
                  required
                  min={13}
                  max={110}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2.5 text-sm text-[#202124] focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Height (cm) * <span className="text-[#1A73E8]">Manual entry</span>
                </label>
                <input
                  type="number"
                  required
                  step="0.5"
                  min={120}
                  max={240}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="e.g. 180"
                  className="w-full rounded-xl border border-[#4285F4]/60 bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#202124] font-medium focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#70757A]">
              Height must be entered manually — ChadCheck uses it as a reference anchor
              for height-normalized ratios instead of guessing height from video.
            </p>
          </div>

          {/* Optional Tape Measurements */}
          <div className="space-y-3 pt-2 border-t border-[#F1F3F4]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#34A853]">
              <Ruler className="w-3.5 h-3.5" />
              Optional Body Measurements (Can add later)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="76"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Shoulders (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={shoulderCm}
                  onChange={(e) => setShoulderCm(e.target.value)}
                  placeholder="120"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Chest (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                  placeholder="102"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Waist (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="79"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Arm (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={armCm}
                  onChange={(e) => setArmCm(e.target.value)}
                  placeholder="37"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">
                  Arm Span (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={armSpanCm}
                  onChange={(e) => setArmSpanCm(e.target.value)}
                  placeholder="183"
                  className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Local Profile & Continue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
