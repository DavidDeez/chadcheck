"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Timer,
  Upload,
  VideoOff,
} from "lucide-react";
import {
  CapturedPhysiqueAngle,
  FrameQualityMetrics,
  NormalizedLandmark,
  PhysiqueCaptureAngle,
  PhysiqueScanResult,
} from "@/types";
import { getPoseLandmarker } from "@/lib/cv/mediapipe";
import {
  combineFrameQuality,
  computeLandmarkStability,
  evaluateImageQuality,
} from "@/lib/cv/quality";
import { drawPoseScanOverlay } from "@/lib/cv/overlay";
import { computePhysiqueAnalysis } from "@/lib/cv/physiqueMetrics";
import { useApp } from "@/context/AppContext";

interface PhysiqueAngleSpec {
  id: PhysiqueCaptureAngle;
  label: string;
  shortLabel: string;
  instruction: string;
}

const PHYSIQUE_STEPS: PhysiqueAngleSpec[] = [
  {
    id: "front",
    label: "Front-Facing Relaxed Posture",
    shortLabel: "Front",
    instruction:
      "Step back ~1.8–2.5m so shoulders, arms, and hips are fully visible. Stand relaxed facing forward.",
  },
  {
    id: "side",
    label: "Side-Facing Posture",
    shortLabel: "Side",
    instruction:
      "Turn 90° sideways in your natural relaxed stance so ear, shoulder, and hip stack cleanly.",
  },
  {
    id: "back",
    label: "Back-Facing Posture",
    shortLabel: "Back",
    instruction:
      "Turn away from the camera with relaxed arms at your sides to verify upper-back and shoulder symmetry.",
  },
];

const FRAMES_PER_POSE = 6;

interface BufferedPose {
  landmarks: NormalizedLandmark[];
  quality: FrameQualityMetrics;
}

export function PhysiqueScanner() {
  const router = useRouter();
  const { profile, settings, addPhysiqueScan } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const bufferRef = useRef<BufferedPose[]>([]);
  const lastSampleTsRef = useRef<number>(0);

  const [status, setStatus] = useState<
    "idle" | "loading_model" | "requesting_camera" | "scanning" | "completed" | "error"
  >("idle");
  const [statusMsg, setStatusMsg] = useState(
    "Ready to start guided 3-angle upper-body & posture scan."
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [delegateUsed, setDelegateUsed] = useState<"GPU" | "CPU">("GPU");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [capturedAngles, setCapturedAngles] = useState<
    Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>
  >({});

  // Countdown timer so user has time to step back cleanly between poses
  const [countdown, setCountdown] = useState<number>(0);
  const countdownRef = useRef<number>(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [poseDetected, setPoseDetected] = useState(false);
  const [liveHint, setLiveHint] = useState("Step back so shoulders & hips fit in frame");
  const [liveWarnings, setLiveWarnings] = useState<string[]>([]);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  const stepIdxRef = useRef(0);
  const capturedRef = useRef<Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>>({});
  const mirrorRef = useRef(true);
  const storeThumbRef = useRef(settings.privacy.storeScanThumbnails);

  useEffect(() => {
    stepIdxRef.current = currentStepIdx;
  }, [currentStepIdx]);

  useEffect(() => {
    capturedRef.current = capturedAngles;
  }, [capturedAngles]);

  useEffect(() => {
    mirrorRef.current = facingMode === "user";
  }, [facingMode]);

  useEffect(() => {
    storeThumbRef.current = settings.privacy.storeScanThumbnails;
  }, [settings.privacy.storeScanThumbnails]);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    countdownRef.current = 0;
    setCountdown(0);
  }, []);

  const triggerStepCountdown = useCallback(
    (seconds = 4) => {
      clearCountdown();
      countdownRef.current = seconds;
      setCountdown(seconds);
      countdownTimerRef.current = setInterval(() => {
        countdownRef.current -= 1;
        setCountdown(Math.max(0, countdownRef.current));
        if (countdownRef.current <= 0) {
          clearCountdown();
        }
      }, 1000);
    },
    [clearCountdown]
  );

  const stopCamera = useCallback(() => {
    clearCountdown();
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [clearCountdown]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const finalizeScan = useCallback(
    async (
      finalAngles: Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>,
      delegate: "GPU" | "CPU"
    ) => {
      stopCamera();
      setSaving(true);
      try {
        const activeProfile = profile ?? {
          id: "primary_local_user",
          displayName: "Local User",
          age: 25,
          heightCm: 178,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const analysis = computePhysiqueAnalysis(finalAngles, activeProfile);
        const list = Object.values(finalAngles).filter(
          (v): v is CapturedPhysiqueAngle => Boolean(v)
        );
        const avgQ = Math.round(
          list.reduce((a, b) => a + b.bestFrameQuality.overallQuality, 0) /
            Math.max(1, list.length)
        );
        const avgLight = Math.round(
          list.reduce((a, b) => a + b.bestFrameQuality.brightness, 0) /
            Math.max(1, list.length)
        );

        const result: PhysiqueScanResult = {
          id: `pscan_${Date.now()}`,
          profileId: activeProfile.id,
          createdAt: new Date().toISOString(),
          delegateUsed: delegate,
          heightCmAtScan: activeProfile.heightCm,
          anglesCaptured: list.map((a) => a.angle),
          angleDetails: finalAngles,
          completenessPct: Math.round((list.length / PHYSIQUE_STEPS.length) * 100),
          averageQuality: avgQ,
          averageLighting: avgLight,
          metrics: analysis.metrics,
          postureMetrics: analysis.postureMetrics,
          heightNormalizedMetrics: analysis.heightNormalizedMetrics,
          scores: analysis.scores,
        };

        await addPhysiqueScan(result);
        setStatus("completed");
        router.push("/physique");
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Could not compute upper-body physique metrics."
        );
        setStatus("error");
      } finally {
        setSaving(false);
      }
    },
    [addPhysiqueScan, profile, router, stopCamera]
  );

  const evaluateUpperBodyVisibility = (
    lms: NormalizedLandmark[],
    angle: PhysiqueCaptureAngle
  ): { ok: boolean; framingScore: number; warnings: string[] } => {
    const warnings: string[] = [];
    const req =
      angle === "side"
        ? [11, 12, 23, 24]
        : [11, 12, 13, 14, 23, 24];

    let visibleCount = 0;
    let outOfBounds = false;
    for (const idx of req) {
      const p = lms[idx];
      if (!p) continue;
      if ((p.visibility ?? 0.8) >= 0.45) visibleCount++;
      if (p.x < 0.03 || p.x > 0.97 || p.y < 0.03 || p.y > 0.97) {
        outOfBounds = true;
      }
    }

    let score = 100;
    if (visibleCount < req.length - (angle === "side" ? 2 : 0)) {
      warnings.push("Ensure both shoulders, arms, and hips are visible inside the box");
      score -= 45;
    }
    if (outOfBounds) {
      warnings.push("Step back slightly so your torso stays inside the dashed guide");
      score -= 30;
    }

    // Check torso orientation hint for side vs front/back
    const shWidth = Math.abs(lms[11].x - lms[12].x);
    const torsoH = Math.max(
      0.01,
      Math.abs((lms[23].y + lms[24].y) / 2 - (lms[11].y + lms[12].y) / 2)
    );
    const widthRatio = shWidth / torsoH;

    if (angle === "side" && widthRatio > 0.58) {
      warnings.push("Turn 90° sideways so your shoulder profile faces the camera");
      score -= 35;
    } else if (angle !== "side" && widthRatio < 0.34) {
      warnings.push(
        angle === "front"
          ? "Square your shoulders directly toward the camera"
          : "Turn your back squarely toward the camera"
      );
      score -= 30;
    }

    return {
      ok: score >= 65 && warnings.length === 0,
      framingScore: Math.max(0, Math.min(100, score)),
      warnings,
    };
  };

  const startScan = useCallback(
    async (preferredFacing: "user" | "environment" = facingMode) => {
      stopCamera();
      setErrorMsg(null);
      setCapturedAngles({});
      capturedRef.current = {};
      setCurrentStepIdx(0);
      stepIdxRef.current = 0;
      bufferRef.current = [];
      prevLandmarksRef.current = null;
      setCaptureProgress(0);

      try {
        setStatus("loading_model");
        const { landmarker, delegate } = await getPoseLandmarker((msg) =>
          setStatusMsg(msg)
        );
        setDelegateUsed(delegate);

        setStatus("requesting_camera");
        setStatusMsg("Requesting camera permission...");

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            "Camera API is unavailable here. You can upload a local upper-body photo below instead."
          );
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: preferredFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) throw new Error("Video element unmounted.");
        video.srcObject = stream;
        await video.play();

        setStatus("scanning");
        setStatusMsg("Live MediaPipe Pose Landmarker active");
        triggerStepCountdown(4);

        let lastUiUpdate = 0;
        let lastVideoTime = -1;

        const loop = (now: number) => {
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || !streamRef.current) return;

          if (vid.readyState >= 2 && vid.videoWidth > 0) {
            if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
            }

            if (vid.currentTime !== lastVideoTime) {
              lastVideoTime = vid.currentTime;
              const detection = landmarker.detectForVideo(vid, now);
              const rawLms = detection.landmarks?.[0] as
                | NormalizedLandmark[]
                | undefined;

              const spec = PHYSIQUE_STEPS[stepIdxRef.current];
              const ctx = canvas.getContext("2d");

              if (!rawLms || rawLms.length < 25) {
                prevLandmarksRef.current = null;
                bufferRef.current = [];
                if (ctx) {
                  drawPoseScanOverlay(ctx, canvas.width, canvas.height, null, {
                    mirror: mirrorRef.current,
                    ready: false,
                    captureProgress: 0,
                  });
                }
                if (now - lastUiUpdate > 150) {
                  lastUiUpdate = now;
                  setPoseDetected(false);
                  setCaptureProgress(0);
                  setLiveHint("Step back into frame so your upper body is detected");
                  setLiveWarnings(["Upper-body landmarks not visible"]);
                }
              } else {
                const vis = evaluateUpperBodyVisibility(rawLms, spec.id);
                const imgQ = evaluateImageQuality(vid);
                const stability = computeLandmarkStability(
                  rawLms,
                  prevLandmarksRef.current,
                  [0, 11, 12, 13, 14, 23, 24]
                );
                prevLandmarksRef.current = rawLms;

                const quality = combineFrameQuality(
                  imgQ,
                  stability,
                  vis.framingScore,
                  vis.warnings
                );

                const readyToSample =
                  countdownRef.current <= 0 &&
                  vis.ok &&
                  quality.brightness >= 50 &&
                  quality.brightness <= 228 &&
                  quality.stabilityScore >= 55;

                if (readyToSample && now - lastSampleTsRef.current >= 160) {
                  lastSampleTsRef.current = now;
                  bufferRef.current.push({
                    landmarks: rawLms.map((p) => ({
                      x: p.x,
                      y: p.y,
                      z: p.z,
                      visibility: p.visibility,
                    })),
                    quality,
                  });
                } else if (!vis.ok) {
                  bufferRef.current = [];
                }

                const prog = Math.min(1, bufferRef.current.length / FRAMES_PER_POSE);

                if (ctx) {
                  drawPoseScanOverlay(ctx, canvas.width, canvas.height, rawLms, {
                    mirror: mirrorRef.current,
                    ready: readyToSample,
                    captureProgress: prog,
                  });
                }

                if (bufferRef.current.length >= FRAMES_PER_POSE) {
                  const best = [...bufferRef.current].sort(
                    (a, b) => b.quality.overallQuality - a.quality.overallQuality
                  )[0];

                  const captured: CapturedPhysiqueAngle = {
                    angle: spec.id,
                    capturedAt: new Date().toISOString(),
                    framesEvaluated: bufferRef.current.length,
                    bestFrameQuality: best.quality,
                    landmarks: best.landmarks,
                  };

                  const nextAngles = {
                    ...capturedRef.current,
                    [spec.id]: captured,
                  };
                  capturedRef.current = nextAngles;
                  setCapturedAngles(nextAngles);
                  bufferRef.current = [];
                  setCaptureProgress(0);

                  const nextIdx = stepIdxRef.current + 1;
                  if (nextIdx >= PHYSIQUE_STEPS.length) {
                    finalizeScan(nextAngles, delegate);
                    return;
                  } else {
                    stepIdxRef.current = nextIdx;
                    setCurrentStepIdx(nextIdx);
                    triggerStepCountdown(5);
                  }
                }

                if (now - lastUiUpdate > 150) {
                  lastUiUpdate = now;
                  setPoseDetected(true);
                  setCaptureProgress(prog);
                  setLiveWarnings(quality.warnings);
                  if (countdownRef.current > 0) {
                    setLiveHint(`Get into ${spec.label} (${countdownRef.current}s)...`);
                  } else if (readyToSample) {
                    setLiveHint("Holding steady — capturing skeleton landmarks...");
                  } else {
                    setLiveHint(quality.warnings[0] ?? spec.instruction);
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        stopCamera();
        const message =
          err instanceof Error
            ? err.name === "NotAllowedError"
              ? "Camera permission denied. Enable camera access in your browser settings and retry."
              : err.message
            : "Failed to initialize physique scanner.";
        setErrorMsg(message);
        setStatus("error");
      }
    },
    [facingMode, finalizeScan, stopCamera, triggerStepCountdown]
  );

  /**
   * Real local photo fallback using MediaPipe PoseLandmarker on a front upper-body photo.
   */
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatus("loading_model");
    setStatusMsg("Loading MediaPipe Pose Landmarker to analyze local photo...");

    try {
      const { landmarker, delegate } = await getPoseLandmarker((msg) =>
        setStatusMsg(msg)
      );
      setDelegateUsed(delegate);

      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not load selected image."));
        img.src = url;
      });

      const off = document.createElement("canvas");
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      off.width = Math.round(img.width * scale);
      off.height = Math.round(img.height * scale);
      const ctx = off.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(img, 0, 0, off.width, off.height);
      URL.revokeObjectURL(url);

      const result = landmarker.detectForVideo(off, performance.now());
      const rawLms = result.landmarks?.[0] as NormalizedLandmark[] | undefined;
      if (!rawLms || rawLms.length < 25) {
        throw new Error(
          "No upper-body pose landmarks detected. Ensure head, shoulders, arms, and hips are visible."
        );
      }

      const quality: FrameQualityMetrics = {
        brightness: 135,
        blurScore: 140,
        stabilityScore: 100,
        framingScore: 86,
        overallQuality: 85,
        warnings: [],
      };

      await finalizeScan(
        {
          front: {
            angle: "front",
            capturedAt: new Date().toISOString(),
            framesEvaluated: 1,
            bestFrameQuality: quality,
            landmarks: rawLms.map((p) => ({
              x: p.x,
              y: p.y,
              z: p.z,
              visibility: p.visibility,
            })),
          },
        },
        delegate
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Photo analysis failed.");
      setStatus("error");
    } finally {
      e.target.value = "";
    }
  };

  const currentSpec = PHYSIQUE_STEPS[currentStepIdx] ?? PHYSIQUE_STEPS[0];
  const capturedCount = Object.keys(capturedAngles).length;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-[#0F172A] flex flex-col p-3 sm:p-5 overflow-y-auto"
          : "space-y-5"
      }
    >
      {/* Header & Step Progress */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border ${
          isFullscreen
            ? "bg-slate-900/90 border-slate-700 text-white"
            : "bg-white border-[#E8EAED] shadow-xs"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F4EA] text-[#137333]">
                <Activity className="w-3.5 h-3.5" />
                MediaPipe 33-Joint Pose Landmarker
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F1F3F4] text-[#5F6368]">
                <Cpu className="w-3 h-3" />
                {delegateUsed} Inference
              </span>
            </div>
            <h2
              className={`text-base sm:text-lg font-bold mt-1.5 ${
                isFullscreen ? "text-white" : "text-[#202124]"
              }`}
            >
              {status === "scanning"
                ? `Step ${currentStepIdx + 1} of ${PHYSIQUE_STEPS.length}: ${currentSpec.label}`
                : "Guided 3-Angle Upper-Body & Posture Scan"}
            </h2>
            <p
              className={`text-xs mt-0.5 ${
                isFullscreen ? "text-slate-300" : "text-[#5F6368]"
              }`}
            >
              {status === "scanning" ? currentSpec.instruction : statusMsg}
            </p>
          </div>

          {status === "scanning" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerStepCountdown(5)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-[#FEF3E6] text-[#D95D0B] hover:bg-[#FDE6CC] cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5" />
                +5s Timer
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = facingMode === "user" ? "environment" : "user";
                  setFacingMode(next);
                  startScan(next);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-[#F1F3F4] text-[#202124] hover:bg-[#E8EAED] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Flip
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold bg-[#F1F3F4] text-[#202124] hover:bg-[#E8EAED] cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4">
          {PHYSIQUE_STEPS.map((step, idx) => {
            const done = Boolean(capturedAngles[step.id]);
            const active = status === "scanning" && idx === currentStepIdx;
            return (
              <button
                key={step.id}
                type="button"
                disabled={status !== "scanning"}
                onClick={() => {
                  bufferRef.current = [];
                  setCurrentStepIdx(idx);
                  triggerStepCountdown(4);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer disabled:cursor-default ${
                  done
                    ? "bg-[#E6F4EA] border-[#CEEAD6] text-[#137333]"
                    : active
                      ? "bg-[#34A853] border-[#34A853] text-white shadow-xs"
                      : isFullscreen
                        ? "bg-slate-800 border-slate-700 text-slate-400"
                        : "bg-[#F8FAFC] border-[#E8EAED] text-[#70757A]"
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  {done && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {idx + 1}. {step.shortLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera & Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <div className="relative rounded-3xl overflow-hidden bg-[#111827] border border-[#E8EAED] aspect-[3/4] sm:aspect-[4/3] w-full shadow-md">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover ${
                facingMode === "user" ? "scale-x-[-1]" : ""
              } ${status === "scanning" ? "opacity-100" : "opacity-0"}`}
            />
            <canvas
              ref={canvasRef}
              className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                status === "scanning" ? "opacity-100" : "opacity-0"
              }`}
            />

            {status === "scanning" && (
              <>
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md flex items-center gap-1.5 ${
                      poseDetected
                        ? "bg-[#34A853]/90 text-white"
                        : "bg-[#EA4335]/90 text-white"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    {poseDetected ? "Skeleton Tracked" : "Step Back Into View"}
                  </div>

                  {profile?.heightCm && (
                    <div className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-900/75 text-white backdrop-blur-md">
                      Ref Height: {profile.heightCm} cm
                    </div>
                  )}
                </div>

                {countdown > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-24 h-24 rounded-full bg-slate-900/75 backdrop-blur-md text-white flex flex-col items-center justify-center border-4 border-[#34A853]">
                      <span className="text-4xl font-extrabold leading-none">
                        {countdown}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider mt-1">
                        Position
                      </span>
                    </div>
                  </div>
                )}

                <div className="absolute bottom-3 inset-x-3 flex flex-col items-center gap-2 pointer-events-none">
                  <div className="px-4 py-2 rounded-2xl bg-slate-900/80 text-white text-xs sm:text-sm font-semibold backdrop-blur-md text-center">
                    {liveHint}
                    {captureProgress > 0 && (
                      <span className="ml-2 text-[#81C995]">
                        ({Math.round(captureProgress * 100)}%)
                      </span>
                    )}
                  </div>
                  {liveWarnings.length > 0 && countdown === 0 && (
                    <div className="px-3.5 py-1.5 rounded-xl bg-[#FBBC04]/95 text-[#202124] text-xs font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{liveWarnings[0]}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {status !== "scanning" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#F8FAFC] to-[#ECFDF3]">
                {status === "error" ? (
                  <div className="max-w-md space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FCE8E6] text-[#EA4335] flex items-center justify-center">
                      <VideoOff className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-[#202124]">
                      Scanner Unavailable
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5F6368]">{errorMsg}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="px-5 py-2.5 rounded-full bg-[#34A853] text-white text-sm font-semibold hover:bg-[#2B8A44] cursor-pointer"
                      >
                        Retry Camera
                      </button>
                      <label className="px-5 py-2.5 rounded-full bg-white border border-[#DADCE0] text-[#202124] text-sm font-semibold cursor-pointer inline-flex items-center gap-2">
                        <Upload className="w-4 h-4 text-[#34A853]" />
                        Analyze Upper-Body Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePhotoUpload}
                        />
                      </label>
                    </div>
                  </div>
                ) : status === "loading_model" || status === "requesting_camera" || saving ? (
                  <div className="space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#E6F4EA] border-t-[#34A853] animate-spin" />
                    <p className="text-sm font-semibold text-[#202124]">
                      {saving
                        ? "Calculating upper-body proportions & posture metrics..."
                        : statusMsg}
                    </p>
                  </div>
                ) : (
                  <div className="max-w-md space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-3xl bg-[#34A853] text-white flex items-center justify-center shadow-md">
                      <Activity className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#202124]">
                        Start 3-Angle Physique & Posture Scan
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5F6368] mt-1.5 leading-relaxed">
                        Prop your phone or laptop at chest height and stand ~2m back.
                        A built-in countdown gives you time to step into Front, Side,
                        and Back poses.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-sm font-semibold shadow-sm cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        Enable Camera & Start Scan
                      </button>
                      <label className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-[#3C4043] text-sm font-semibold cursor-pointer">
                        <Upload className="w-4 h-4 text-[#34A853]" />
                        Analyze Upper-Body Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePhotoUpload}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {status === "scanning" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStatus("idle");
                  }}
                  className="px-4 py-2 rounded-full bg-white border border-[#DADCE0] text-xs font-semibold text-[#5F6368] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => startScan()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#DADCE0] text-xs font-semibold text-[#5F6368] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
              </div>

              {capturedCount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => finalizeScan(capturedAngles, delegateUsed)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finish Now ({capturedCount}/{PHYSIQUE_STEPS.length} poses)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Side Guidance & Transparency Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="fit-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#202124]">
              Scan Setup Checklist
            </h3>
            <ul className="space-y-2 text-xs text-[#5F6368]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
                <span>Wear fitted clothing so shoulder & hip landmarks track cleanly.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
                <span>Keep camera level at chest height (~1.8–2.5m away) to avoid tilt distortion.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#34A853] shrink-0 mt-0.5" />
                <span>
                  Height reference:{" "}
                  <strong className="text-[#202124]">
                    {profile?.heightCm ? `${profile.heightCm} cm (User Entered)` : "Set in Profile"}
                  </strong>
                </span>
              </li>
            </ul>
          </div>

          <div className="fit-card p-5 space-y-2 bg-[#FEF7E0]/60 border-[#FEEFC3]">
            <div className="text-xs font-bold text-[#B06000]">
              Honest Computer-Vision Scope
            </div>
            <p className="text-xs text-[#5F6368] leading-relaxed">
              Camera pose tracking produces visual proportion & posture estimates
              only. ChadCheck never claims to measure body-fat %, muscle mass, or
              tape circumferences from ordinary webcam photos.
            </p>
          </div>

          <div className="fit-card p-5 space-y-2 bg-[#F8FAFC]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#137333]">
              <ShieldCheck className="w-4 h-4" />
              100% On-Device Processing
            </div>
            <p className="text-xs text-[#5F6368] leading-relaxed">
              Skeleton tracking runs locally via MediaPipe WASM. Camera frames never
              leave your device.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
