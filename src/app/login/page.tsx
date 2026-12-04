"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { JawlineLogo } from "@/components/ui/JawlineLogo";
import { useApp } from "@/context/AppContext";

export default function LoginPage() {
  const router = useRouter();
  const { logIn, continueAsGuest } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await logIn({ email, password, remember });
      router.push("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in. Please retry."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = async () => {
    await continueAsGuest();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#EEF4FF] to-[#F3FBF6] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <Link href="/" className="inline-flex flex-col items-center gap-3">
            <JawlineLogo size={56} className="shadow-md rounded-[18px]" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#202124]">
                Welcome back to ChadCheck
              </h1>
              <p className="text-sm text-[#5F6368] mt-1">
                Sign in to access your local scans, 10-tier ratings & progress
              </p>
            </div>
          </Link>
        </div>

        {/* Auth Card */}
        <div className="fit-card p-6 sm:p-8 space-y-5 bg-white/95 backdrop-blur-sm">
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FCE8E6] border border-[#FAD2CF] text-xs font-semibold text-[#C5221F]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4043] mb-1.5">
                Email address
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
                  className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#202124] focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4043] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#70757A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#DADCE0] bg-white pl-10 pr-10 py-2.5 text-sm text-[#202124] focus:outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#70757A] hover:text-[#202124] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#5F6368] cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#4285F4]"
                />
                <span>Keep me signed in on this device</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span>{submitting ? "Signing in..." : "Log In"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E8EAED]" />
            <span className="shrink mx-3 text-[11px] font-medium text-[#70757A]">
              OR
            </span>
            <div className="flex-grow border-t border-[#E8EAED]" />
          </div>

          <button
            type="button"
            onClick={handleGuest}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#F8FAFC] hover:bg-[#F1F3F4] border border-[#DADCE0] text-xs sm:text-sm font-semibold text-[#3C4043] transition-colors cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-[#34A853]" />
            Continue as Local Guest
          </button>

          <p className="text-center text-xs text-[#5F6368]">
            Don&apos;t have an account yet?{" "}
            <Link
              href="/signup"
              className="font-bold text-[#1A73E8] hover:underline"
            >
              Create Account
            </Link>
          </p>
        </div>

        {/* Local Privacy Notice */}
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-white/80 border border-[#E8EAED] text-[11px] text-[#5F6368]">
          <ShieldCheck className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
          <span>
            <strong>Zero-Cloud Local Auth:</strong> Credentials are salted and
            SHA-256 hashed directly in your browser. Your scans and biometrics
            never leave your device.
          </span>
        </div>
      </div>
    </div>
  );
}
