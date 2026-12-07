"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { JawlineLogo } from "@/components/ui/JawlineLogo";

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-paper text-ink py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <JawlineLogo size={36} className="rounded-xl" />
            <span className="font-display text-xl text-ink">ChadCheck</span>
          </Link>
          <Link
            href="/"
            className="btn-kiln-ghost text-xs min-h-[36px] px-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to App
          </Link>
        </div>

        <section className="fit-card p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-paper-3 border border-rule text-xs font-medium text-ink-2">
              <ShieldCheck className="w-3.5 h-3.5 text-success" />
              Privacy Policy & Terms of Use
            </span>
            <h1 className="font-display text-2xl sm:text-3xl text-ink">
              Your Privacy Comes First
            </h1>
            <p className="text-xs text-muted">
              Last updated: December 2026
            </p>
          </div>

          <div className="space-y-4 text-sm text-ink-2 leading-relaxed">
            <div className="rounded-well bg-paper border border-rule p-4 space-y-1.5">
              <h2 className="font-display text-lg text-ink">
                1. Camera & Biometric Processing
              </h2>
              <p>
                All 3D facial and upper-body landmark detection runs directly on
                your device in your browser using MediaPipe. Raw video streams
                are never uploaded or recorded. By default, ChadCheck does not
                save scan photos unless you explicitly turn on local thumbnails
                in Settings.
              </p>
            </div>

            <div className="rounded-well bg-paper border border-rule p-4 space-y-1.5">
              <h2 className="font-display text-lg text-ink">
                2. Optional Hybrid Vision AI
              </h2>
              <p>
                When Vision AI visual assessment is enabled on signed-in
                accounts, up to three compact scan frames are transmitted over
                encrypted HTTPS strictly to compute visual grooming, skin, and
                presentation scores, and are immediately discarded from memory
                after your scan finishes. They are never stored in our database
                or shared publicly.
              </p>
            </div>

            <div className="rounded-well bg-paper border border-rule p-4 space-y-1.5">
              <h2 className="font-display text-lg text-ink">
                3. Account Data & Full Deletion
              </h2>
              <p>
                Your profile details, numeric ratios, and scan history are
                protected by row-level access controls so only your signed-in
                account can read or modify them. You can export your data or
                permanently delete all local and cloud records at any time from{" "}
                <Link href="/settings" className="text-ink underline">
                  Settings
                </Link>
                .
              </p>
            </div>

            <div className="rounded-well bg-paper border border-rule p-4 space-y-1.5">
              <h2 className="font-display text-lg text-ink">
                4. Wellness & Entertainment Disclaimer
              </h2>
              <p>
                ChadCheck provides subjective aesthetic proportions, posture
                indicators, and lifestyle/grooming suggestions for personal
                tracking and entertainment only. Nothing in this application
                constitutes medical, dermatological, psychological, or surgical
                advice. You must be at least 13 years old to use ChadCheck.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
