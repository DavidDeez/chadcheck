"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Plus, Ruler, Save, Trash2, User } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SourceBadge } from "@/components/ui/Badge";
import { UserGender, UserProfile } from "@/types";

export default function ProfilePage() {
  const {
    profile,
    manualMeasurements,
    updateProfile,
    addManualMeasurement,
    removeManualMeasurement,
  } = useApp();

  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState<UserGender>("male");
  const [age, setAge] = useState("25");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [shoulderCm, setShoulderCm] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipCm, setHipCm] = useState("");
  const [bustCm, setBustCm] = useState("");
  const [underbustCm, setUnderbustCm] = useState("");
  const [cupSize, setCupSize] = useState("");
  const [armCm, setArmCm] = useState("");
  const [armSpanCm, setArmSpanCm] = useState("");
  const [notes, setNotes] = useState("");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setGender(profile.gender ?? "male");
      setAge(String(profile.age));
      setHeightCm(String(profile.heightCm));
      setWeightKg(profile.weightKg ? String(profile.weightKg) : "");
      setShoulderCm(
        profile.shoulderCircumferenceCm
          ? String(profile.shoulderCircumferenceCm)
          : ""
      );
      setChestCm(
        profile.chestCircumferenceCm ? String(profile.chestCircumferenceCm) : ""
      );
      setWaistCm(
        profile.waistCircumferenceCm ? String(profile.waistCircumferenceCm) : ""
      );
      setHipCm(
        profile.hipCircumferenceCm ? String(profile.hipCircumferenceCm) : ""
      );
      setBustCm(
        profile.bustCircumferenceCm ? String(profile.bustCircumferenceCm) : ""
      );
      setUnderbustCm(
        profile.underbustCircumferenceCm
          ? String(profile.underbustCircumferenceCm)
          : ""
      );
      setCupSize(profile.cupSize ?? "");
      setArmCm(
        profile.armCircumferenceCm ? String(profile.armCircumferenceCm) : ""
      );
      setArmSpanCm(profile.armSpanCm ? String(profile.armSpanCm) : "");
    }
  }, [profile]);

  const parseOpt = (v: string): number | undefined => {
    const trimmed = v.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const handleSave = async (logSnapshot: boolean) => {
    setError(null);
    setSavedBanner(null);

    const h = Number(heightCm);
    const a = Number(age);
    if (!displayName.trim()) {
      setError("Display name is required.");
      return;
    }
    if (!Number.isFinite(a) || a < 13 || a > 110) {
      setError("Enter a valid age (13–110).");
      return;
    }
    if (!Number.isFinite(h) || h < 120 || h > 240) {
      setError(
        "Height in centimetres (120–240 cm) must be manually entered."
      );
      return;
    }

    const now = new Date().toISOString();
    const updated: UserProfile = {
      id: profile?.id ?? "primary_local_user",
      displayName: displayName.trim(),
      gender,
      age: Math.round(a),
      heightCm: Math.round(h * 10) / 10,
      weightKg: parseOpt(weightKg),
      shoulderCircumferenceCm: parseOpt(shoulderCm),
      chestCircumferenceCm: parseOpt(chestCm),
      waistCircumferenceCm: parseOpt(waistCm),
      hipCircumferenceCm: parseOpt(hipCm),
      bustCircumferenceCm: parseOpt(bustCm),
      underbustCircumferenceCm: parseOpt(underbustCm),
      cupSize: cupSize.trim() || undefined,
      armCircumferenceCm: parseOpt(armCm),
      armSpanCm: parseOpt(armSpanCm),
      createdAt: profile?.createdAt ?? now,
      updatedAt: now,
    };

    await updateProfile(updated);

    if (logSnapshot) {
      await addManualMeasurement({
        id: `meas_${Date.now()}`,
        recordedAt: now,
        heightCm: updated.heightCm,
        weightKg: updated.weightKg,
        shoulderCircumferenceCm: updated.shoulderCircumferenceCm,
        chestCircumferenceCm: updated.chestCircumferenceCm,
        waistCircumferenceCm: updated.waistCircumferenceCm,
        hipCircumferenceCm: updated.hipCircumferenceCm,
        bustCircumferenceCm: updated.bustCircumferenceCm,
        cupSize: updated.cupSize,
        armCircumferenceCm: updated.armCircumferenceCm,
        armSpanCm: updated.armSpanCm,
        notes: notes.trim() || undefined,
      });
      setNotes("");
      setSavedBanner("Profile updated and new measurement snapshot logged!");
    } else {
      setSavedBanner("Profile saved!");
    }
  };

  // Real calculated ratios from manually entered numbers
  const isFemale = gender === "female";
  const hVal = Number(heightCm) || 0;
  const wVal = parseOpt(weightKg);
  const waistVal = parseOpt(waistCm);
  const hipVal = parseOpt(hipCm);
  const bustVal = parseOpt(bustCm);
  const shVal = parseOpt(shoulderCm);
  const armSpanVal = parseOpt(armSpanCm);

  const bmi =
    hVal > 0 && wVal ? Math.round((wVal / ((hVal / 100) ** 2)) * 10) / 10 : null;
  const waistToHeight =
    hVal > 0 && waistVal ? Math.round((waistVal / hVal) * 1000) / 1000 : null;
  const waistToHip =
    waistVal && hipVal ? Math.round((waistVal / hipVal) * 100) / 100 : null;
  const bustToWaist =
    bustVal && waistVal ? Math.round((bustVal / waistVal) * 100) / 100 : null;
  const shoulderToWaist =
    shVal && waistVal ? Math.round((shVal / waistVal) * 100) / 100 : null;
  const apeIndex =
    hVal > 0 && armSpanVal
      ? Math.round((armSpanVal / hVal) * 1000) / 1000
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
          My Profile & Measurements
        </h1>
        <p className="text-sm text-[#5F6368] mt-0.5">
          Manually enter your height and optional tape measurements for calibrated
          height-normalized ratios.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile Form */}
        <section className="lg:col-span-7 fit-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E8F0FE] text-[#4285F4] flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#202124]">
                  Local Biometric Baseline
                </h2>
                <SourceBadge source="user_entered" />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-[#FCE8E6] border border-[#FAD2CF] text-xs font-medium text-[#C5221F]">
              {error}
            </div>
          )}

          {savedBanner && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#E6F4EA] border border-[#CEEAD6] text-xs font-semibold text-[#137333]">
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedBanner}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4043] mb-1.5">
                Aesthetic Profile (Gender) *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: "male",
                      title: "Male",
                      sub: "Muscular & V-Taper Calibration",
                    },
                    {
                      id: "female",
                      title: "Female",
                      sub: "Hourglass, Hip & Bust Calibration",
                    },
                  ] as const
                ).map((opt) => {
                  const active = gender === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGender(opt.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? opt.id === "female"
                            ? "border-pink-400/70 bg-pink-500/15 ring-1 ring-pink-400/40"
                            : "border-blue-400/70 bg-blue-500/15 ring-1 ring-blue-400/40"
                          : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="text-xs font-bold text-[#202124]">
                        {opt.title}
                      </div>
                      <div className="text-[10px] text-[#70757A] mt-0.5">
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                Display Name / Nickname *
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4285F4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                Age (years) *
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4285F4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1A73E8] mb-1">
                Height (cm) * · Manual Anchor
              </label>
              <input
                type="number"
                step="0.5"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g. 180"
                className="w-full rounded-xl border border-[#4285F4]/60 bg-[#F8FBFF] px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#4285F4]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#F1F3F4]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E8E3E] mb-3">
              <Ruler className="w-3.5 h-3.5" />
              Optional Physical Tape Measurements
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {(isFemale
                ? [
                    { label: "Weight (kg)", val: weightKg, set: setWeightKg, ph: "58" },
                    { label: "Bust (cm)", val: bustCm, set: setBustCm, ph: "90" },
                    { label: "Underbust (cm)", val: underbustCm, set: setUnderbustCm, ph: "74" },
                    { label: "Waist (cm)", val: waistCm, set: setWaistCm, ph: "65" },
                    { label: "Hips (cm)", val: hipCm, set: setHipCm, ph: "95" },
                  ]
                : [
                    { label: "Weight (kg)", val: weightKg, set: setWeightKg, ph: "76" },
                    { label: "Shoulders (cm)", val: shoulderCm, set: setShoulderCm, ph: "120" },
                    { label: "Chest (cm)", val: chestCm, set: setChestCm, ph: "102" },
                    { label: "Waist (cm)", val: waistCm, set: setWaistCm, ph: "79" },
                    { label: "Arm (cm)", val: armCm, set: setArmCm, ph: "37" },
                    { label: "Arm Span (cm)", val: armSpanCm, set: setArmSpanCm, ph: "183" },
                  ]
              ).map((field) => (
                <div key={field.label}>
                  <label className="block text-xs font-medium text-[#5F6368] mb-1">
                    {field.label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={field.val}
                    onChange={(e) => field.set(e.target.value)}
                    placeholder={field.ph}
                    className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                  />
                </div>
              ))}

              {isFemale && (
                <div>
                  <label className="block text-xs font-medium text-[#5F6368] mb-1">
                    Cup Size (Optional)
                  </label>
                  <select
                    value={cupSize}
                    onChange={(e) => setCupSize(e.target.value)}
                    className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                  >
                    <option value="">Auto / None</option>
                    {["AA", "A", "B", "C", "D", "DD", "E", "F", "G+"].map((c) => (
                      <option key={c} value={c}>
                        {c} Cup
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="mt-3">
              <label className="block text-xs font-medium text-[#5F6368] mb-1">
                Optional Note (when logging a new measurement snapshot)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Morning fasted measurement after 6-week block"
                className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#34A853]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Profile
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E6F4EA] hover:bg-[#CEEAD6] text-[#137333] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save & Log Progress Snapshot
            </button>
          </div>
        </section>

        {/* Right Side: Height-Normalized Exact Calculated Ratios + History */}
        <div className="lg:col-span-5 space-y-5">
          <section className="fit-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#202124]">
                Calculated Manual Ratios
              </h2>
              <SourceBadge source="calculated_ratio" />
            </div>
            <p className="text-xs text-[#5F6368] text-justify">
              Exact mathematical ratios derived solely from your manually entered
              height and tape measurements (zero guesswork).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                <div className="text-[11px] text-[#70757A]">Waist-to-Height</div>
                <div className="text-lg font-bold text-[#202124] mt-0.5">
                  {waistToHeight !== null ? waistToHeight.toFixed(3) : "—"}
                </div>
                <div className="text-[10px] text-[#70757A] mt-0.5">
                  Ref: {isFemale ? "0.39 – 0.46" : "0.42 – 0.49"}
                </div>
              </div>

              {isFemale ? (
                <>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                    <div className="text-[11px] text-[#70757A]">
                      Waist-to-Hip (WHR)
                    </div>
                    <div className="text-lg font-bold text-[#202124] mt-0.5">
                      {waistToHip !== null ? waistToHip.toFixed(2) : "—"}
                    </div>
                    <div className="text-[10px] text-[#70757A] mt-0.5">
                      Ref: 0.66 – 0.73
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                    <div className="text-[11px] text-[#70757A]">
                      Bust-to-Waist
                    </div>
                    <div className="text-lg font-bold text-[#202124] mt-0.5">
                      {bustToWaist !== null ? `${bustToWaist.toFixed(2)} : 1` : "—"}
                    </div>
                    <div className="text-[10px] text-[#70757A] mt-0.5">
                      Ref: 1.30 – 1.48 : 1
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                    <div className="text-[11px] text-[#70757A]">
                      Shoulder-to-Waist (Tape)
                    </div>
                    <div className="text-lg font-bold text-[#202124] mt-0.5">
                      {shoulderToWaist !== null
                        ? `${shoulderToWaist.toFixed(2)} : 1`
                        : "—"}
                    </div>
                    <div className="text-[10px] text-[#70757A] mt-0.5">
                      Ref: 1.48 – 1.68 : 1
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                    <div className="text-[11px] text-[#70757A]">
                      Arm-Span / Height
                    </div>
                    <div className="text-lg font-bold text-[#202124] mt-0.5">
                      {apeIndex !== null ? apeIndex.toFixed(3) : "—"}
                    </div>
                    <div className="text-[10px] text-[#70757A] mt-0.5">
                      Ape Index (≈ 1.00)
                    </div>
                  </div>
                </>
              )}

              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5">
                <div className="text-[11px] text-[#70757A]">BMI Context</div>
                <div className="text-lg font-bold text-[#202124] mt-0.5">
                  {bmi !== null ? bmi.toFixed(1) : "—"}
                </div>
                <div className="text-[10px] text-[#70757A] mt-0.5">
                  Weight ÷ Height²
                </div>
              </div>
            </div>
          </section>

          <section className="fit-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202124]">
              Logged Measurement Snapshots ({manualMeasurements.length})
            </h2>
            {manualMeasurements.length === 0 ? (
              <p className="text-xs text-[#70757A]">
                Click &ldquo;Save & Log Progress Snapshot&rdquo; to track tape changes over time.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {manualMeasurements.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-2 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E8EAED]"
                  >
                    <div className="text-xs">
                      <div className="font-semibold text-[#202124]">
                        {new Date(entry.recordedAt).toLocaleDateString()} ·{" "}
                        {entry.heightCm} cm
                        {entry.weightKg ? ` · ${entry.weightKg} kg` : ""}
                      </div>
                      <div className="text-[11px] text-[#5F6368] mt-0.5">
                        {[
                          entry.shoulderCircumferenceCm &&
                            `Sh ${entry.shoulderCircumferenceCm}cm`,
                          entry.chestCircumferenceCm &&
                            `Ch ${entry.chestCircumferenceCm}cm`,
                          entry.waistCircumferenceCm &&
                            `Wa ${entry.waistCircumferenceCm}cm`,
                          entry.armCircumferenceCm &&
                            `Arm ${entry.armCircumferenceCm}cm`,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Height baseline only"}
                      </div>
                      {entry.notes && (
                        <div className="text-[11px] italic text-[#70757A] mt-0.5">
                          {entry.notes}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeManualMeasurement(entry.id)}
                      className="p-1.5 text-[#70757A] hover:text-[#EA4335] cursor-pointer"
                      aria-label="Delete snapshot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
