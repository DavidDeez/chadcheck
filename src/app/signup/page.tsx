"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Ruler,
  User,
} from "lucide-react";
import { JawlineLogo } from "@/components/ui/JawlineLogo";
import { useApp } from "@/context/AppContext";

export default function SignUpPage() {
  const router = useRouter();
  const { hydrated, session, signUp } = useApp();

  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [age, setAge] = useState("24");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const navigateAfterAuth = () => {
    const saved =
      typeof window !== "undefined"
        ? window.sessionStorage.getItem("chadcheck_redirect_after_auth")
        : null;
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("chadcheck_redirect_after_auth");
    }
    router.replace(saved && saved !== "/login" && saved !== "/signup" ? saved : "/");
  };

  useEffect(() => {
    if (hydrated && session) {
      navigateAfterAuth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const ageNum = Number(age);
    const heightNum = Number(heightCm);
    const weightNum = weightKg.trim() ? Number(weightKg) : undefined;

    if (!Number.isFinite(ageNum) || ageNum < 13 || ageNum > 110) {
      setError("Please enter a valid age between 13 and 110.");
      return;
    }
    if (!Number.isFinite(heightNum) || heightNum < 120 || heightNum > 240) {
      setError(
        "Please enter your manual height in centimetres (120–240 cm) for accurate body-proportion calibration."
      );
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        displayName,
        gender,
        email,
        password,
        age: ageNum,
        heightCm: heightNum,
        weightKg:
          weightNum && Number.isFinite(weightNum) && weightNum > 0
            ? weightNum
            : undefined,
      });
      navigateAfterAuth();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#EEF4FF] to-[#F3FBF6] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg space-y-5 my-4">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <Link href="/" className="inline-flex flex-col items-center gap-2.5">
            <JawlineLogo size={54} className="shadow-md rounded-[18px]" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#202124]">
                Create Account
              </h1>
              <p className="text-xs text-[#5F6368] mt-0.5">
                Get started with ChadCheck
              </p>
            </div>
          </Link>
        </div>

        {/* Sign Up Form Card */}
        <div className="fit-card p-6 sm:p-8 space-y-5 bg-white/95 backdrop-blur-sm">
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FCE8E6] border border-[#FAD2CF] text-xs font-semibold text-[#C5221F]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Gender Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#3C4043] mb-1.5">
                Aesthetic Profile *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: "male",
                      title: "Male",
                      sub: "Muscular & V-Taper",
                    },
                    {
                      id: "female",
                      title: "Female",
                      sub: "Hourglass & Proportions",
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Display name / nickname *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#70757A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Alex"
                    className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Email address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#70757A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Password * (min 6 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#70757A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-9 py-2.5 text-sm focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#70757A] cursor-pointer"
                    aria-label="Toggle password"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Confirm password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#70757A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                  />
                </div>
              </div>
            </div>

            {/* Biometric Baseline Calibration */}
            <div className="pt-3 border-t border-[#F1F3F4] space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E8E3E]">
                <Ruler className="w-3.5 h-3.5" />
                Biometric Reference (Manual Entry)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                    Age *
                  </label>
                  <input
                    type="number"
                    required
                    min={13}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm focus:outline-none focus:border-[#34A853]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1A73E8] mb-1">
                    Height (cm) *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.5"
                    min={120}
                    max={240}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="180"
                    className="w-full rounded-xl border border-[#4285F4]/60 bg-[#F8FBFF] px-3 py-2 text-sm font-semibold focus:outline-none focus:border-[#4285F4]"
                  />
                </div>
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
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span>{submitting ? "Creating local account..." : "Create Account & Enter"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-[#5F6368]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-[#1A73E8] hover:underline"
            >
              Log In
            </Link>
          </p>
          <p className="text-center text-[11px] text-muted">
            By signing up you agree to our{" "}
            <Link href="/legal" className="text-ink hover:underline">
              Privacy Policy &amp; Terms of Use
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
