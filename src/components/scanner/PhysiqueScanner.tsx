"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  VideoOff,
  Volume2,
  VolumeX,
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
import { speakCoach, stopVoiceCoach } from "@/lib/cv/voice";
import {
  blendPhysiqueScoresWithVision,
  captureAnalysisFrame,
  requestVisionAnalysis,
} from "@/lib/ai/vision";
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
    label: "Front View",
    shortLabel: "Front",
    instruction: "Stand relaxed ~2m back facing the camera.",
  },
  {
    id: "side",
    label: "Side View",
    shortLabel: "Side",
    instruction: "Turn 90° sideways in your natural standing posture.",
  },
  {
    id: "back",
    label: "Back View",
    shortLabel: "Back",
    instruction: "Turn your back squarely to the camera.",
  },
];

const FRAMES_PER_POSE = 3;

interface BufferedPose {
  landmarks: NormalizedLandmark[];
  quality: FrameQualityMetrics;
}

export function PhysiqueScanner() {
  const router = useRouter();
  const { profile, addPhysiqueScan } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const bufferRef = useRef<BufferedPose[]>([]);
  const lastSampleTsRef = useRef<number>(0);
  const latestLivePoseRef = useRef<BufferedPose | null>(null);

  const [inputMode, setInputMode] = useState<"live" | "photos">("live");
  const [status, setStatus] = useState<
    "idle" | "loading_model" | "requesting_camera" | "scanning" | "completed" | "error"
  >("idle");
  const [statusMsg, setStatusMsg] = useState("Ready to scan");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [delegateUsed, setDelegateUsed] = useState<"GPU" | "CPU">("GPU");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [hasHardwareTorch, setHasHardwareTorch] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [capturedAngles, setCapturedAngles] = useState<
    Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>
  >({});

  const [slotPreviews, setSlotPreviews] = useState<
    Partial<Record<PhysiqueCaptureAngle, string>>
  >({});
  const [processingSlot, setProcessingSlot] =
    useState<PhysiqueCaptureAngle | null>(null);

  const [countdown, setCountdown] = useState<number>(0);
  const countdownRef = useRef<number>(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [poseDetected, setPoseDetected] = useState(false);
  const [liveHint, setLiveHint] = useState("Step back so shoulders & hips fit");
  const [liveWarnings, setLiveWarnings] = useState<string[]>([]);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  const stepIdxRef = useRef(0);
  const capturedRef = useRef<
    Partial<Record<PhysiqueCaptureAngle, CapturedPhysiqueAngle>>
  >({});
  const mirrorRef = useRef(true);
  const voiceRef = useRef(true);
  const visionFramesRef = useRef<Partial<Record<PhysiqueCaptureAngle, string>>>(
    {}
  );

  useEffect(() => {
    voiceRef.current = voiceEnabled;
    if (!voiceEnabled) stopVoiceCoach();
  }, [voiceEnabled]);

  useEffect(() => {
    stepIdxRef.current = currentStepIdx;
    if (status === "scanning") {
      const spec = PHYSIQUE_STEPS[currentStepIdx];
      if (spec) {
        speakCoach(`${spec.label}. ${spec.instruction}`, {
          enabled: voiceRef.current,
          force: true,
        });
      }
    }
  }, [currentStepIdx, status]);

  useEffect(() => {
    capturedRef.current = capturedAngles;
  }, [capturedAngles]);

  useEffect(() => {
    mirrorRef.current = facingMode === "user";
  }, [facingMode]);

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

  const applyTorchToStream = useCallback(
    async (stream: MediaStream | null, enabled: boolean) => {
      if (!stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      try {
        const caps =
          typeof track.getCapabilities === "function"
            ? (track.getCapabilities() as MediaTrackCapabilities & {
                torch?: boolean;
              })
            : null;
        const supported = Boolean(caps && caps.torch);
        setHasHardwareTorch(supported);
        if (supported) {
          await track.applyConstraints({
            advanced: [{ torch: enabled } as MediaTrackConstraintSet],
          });
        }
      } catch {
        setHasHardwareTorch(false);
      }
    },
    []
  );

  const toggleTorch = useCallback(async () => {
    const next = !torchEnabled;
    setTorchEnabled(next);
    await applyTorchToStream(streamRef.current, next);
  }, [applyTorchToStream, torchEnabled]);

  const stopCamera = useCallback(() => {
    stopVoiceCoach();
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
    setHasHardwareTorch(false);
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
      setErrorMsg(null);
      try {
        const activeProfile = profile ?? {
          id: "primary_local_user",
          displayName: "User",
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

        let finalScores = analysis.scores;
        let visionReview = undefined;

        const visionImages: { angle: string; dataUrl: string }[] = [];
        for (const a of ["front", "side", "back"] as PhysiqueCaptureAngle[]) {
          const dataUrl = visionFramesRef.current[a];
          if (dataUrl) visionImages.push({ angle: a, dataUrl });
        }

        if (visionImages.length > 0) {
          setStatusMsg("Running Vision AI visual assessment...");
          const rawReview = await requestVisionAnalysis({
            mode: "physique",
            gender: activeProfile.gender ?? "male",
            images: visionImages,
            geometrySummary: {
              physiquePresentation: analysis.scores.physiquePresentation,
              vTaper: analysis.scores.vTaper,
              posture: analysis.scores.posture,
              upperBodySymmetry: analysis.scores.upperBodySymmetry,
            },
          });
          if (rawReview) {
            const blended = blendPhysiqueScoresWithVision(
              analysis.scores,
              rawReview
            );
            finalScores = blended.scores;
            visionReview = blended.review;
          }
        }
        visionFramesRef.current = {};

        const result: PhysiqueScanResult = {
          id: `pscan_${Date.now()}`,
          profileId: activeProfile.id,
          createdAt: new Date().toISOString(),
          delegateUsed: delegate,
          heightCmAtScan: activeProfile.heightCm,
          anglesCaptured: list.map((a) => a.angle),
          angleDetails: finalAngles,
          completenessPct: Math.round(
            (list.length / PHYSIQUE_STEPS.length) * 100
          ),
          averageQuality: avgQ,
          averageLighting: avgLight,
          metrics: analysis.metrics,
          postureMetrics: analysis.postureMetrics,
          heightNormalizedMetrics: analysis.heightNormalizedMetrics,
          scores: finalScores,
          visionReview,
        };

        await addPhysiqueScan(result);
        setStatus("completed");
        router.push("/physique");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not analyze body views."
        );
        setStatus("error");
      } finally {
        setSaving(false);
      }
    },
    [addPhysiqueScan, profile, router, stopCamera]
  );

  const commitManualLiveSnap = () => {
    const pose = latestLivePoseRef.current;
    if (!pose) return;
    const spec = PHYSIQUE_STEPS[stepIdxRef.current];
    const vid = videoRef.current;
    if (vid) {
      const frameUrl = captureAnalysisFrame(vid);
      if (frameUrl) visionFramesRef.current[spec.id] = frameUrl;
    }
    const captured: CapturedPhysiqueAngle = {
      angle: spec.id,
      capturedAt: new Date().toISOString(),
      framesEvaluated: 1,
      bestFrameQuality: pose.quality,
      landmarks: pose.landmarks,
    };
    const nextAngles = { ...capturedRef.current, [spec.id]: captured };
    capturedRef.current = nextAngles;
    setCapturedAngles(nextAngles);
    bufferRef.current = [];
    setCaptureProgress(0);

    const nextIdx = stepIdxRef.current + 1;
    if (nextIdx >= PHYSIQUE_STEPS.length) {
      finalizeScan(nextAngles, delegateUsed);
    } else {
      stepIdxRef.current = nextIdx;
      setCurrentStepIdx(nextIdx);
      triggerStepCountdown(4);
    }
  };

  const evaluateUpperBodyVisibility = (
    lms: NormalizedLandmark[],
    angle: PhysiqueCaptureAngle
  ): { ok: boolean; framingScore: number; warnings: string[] } => {
    const warnings: string[] = [];
    const req = angle === "side" ? [11, 12, 23, 24] : [11, 12, 13, 14, 23, 24];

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
      warnings.push("Keep shoulders, arms, and hips visible");
      score -= 45;
    }
    if (outOfBounds) {
      warnings.push("Step back slightly");
      score -= 30;
    }

    const shWidth = Math.abs(lms[11].x - lms[12].x);
    const torsoH = Math.max(
      0.01,
      Math.abs((lms[23].y + lms[24].y) / 2 - (lms[11].y + lms[12].y) / 2)
    );
    const widthRatio = shWidth / torsoH;

    if (angle === "side" && widthRatio > 0.58) {
      warnings.push("Turn 90° sideways");
      score -= 35;
    } else if (angle !== "side" && widthRatio < 0.34) {
      warnings.push(
        angle === "front" ? "Face squarely forward" : "Face squarely away"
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
      visionFramesRef.current = {};
      setCurrentStepIdx(0);
      stepIdxRef.current = 0;
      bufferRef.current = [];
      prevLandmarksRef.current = null;
      latestLivePoseRef.current = null;
      setCaptureProgress(0);

      try {
        setStatus("loading_model");
        setStatusMsg("Preparing scanner...");
        const { landmarker, delegate } = await getPoseLandmarker();
        setDelegateUsed(delegate);

        setStatus("requesting_camera");
        setStatusMsg("Requesting camera access...");

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            "Camera unavailable. Switch to Capture / Upload Views."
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
        await applyTorchToStream(stream, torchEnabled);

        const video = videoRef.current;
        if (!video) throw new Error("Camera view unavailable.");
        video.srcObject = stream;
        await video.play();

        setStatus("scanning");
        setStatusMsg("Scanner active");
        triggerStepCountdown(2);

        let lastUiUpdate = 0;
        let lastQualityEval = 0;
        let cachedImgQ = { brightness: 130, blurScore: 100, warnings: [] as string[] };
        let lastVideoTime = -1;

        const loop = (now: number) => {
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || !streamRef.current) return;

          if (vid.readyState >= 2 && vid.videoWidth > 0) {
            if (
              canvas.width !== vid.videoWidth ||
              canvas.height !== vid.videoHeight
            ) {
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
                latestLivePoseRef.current = null;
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
                  setLiveHint("Step back into frame");
                  setLiveWarnings(["Upper body not visible"]);
                }
              } else {
                const vis = evaluateUpperBodyVisibility(rawLms, spec.id);
                if (now - lastQualityEval > 130) {
                  lastQualityEval = now;
                  cachedImgQ = evaluateImageQuality(vid);
                }
                const stability = computeLandmarkStability(
                  rawLms,
                  prevLandmarksRef.current,
                  [0, 11, 12, 13, 14, 23, 24]
                );
                prevLandmarksRef.current = rawLms;

                const quality = combineFrameQuality(
                  cachedImgQ,
                  stability,
                  vis.framingScore,
                  vis.warnings
                );

                const cleanLms = rawLms.map((p) => ({
                  x: p.x,
                  y: p.y,
                  z: p.z,
                  visibility: p.visibility,
                }));
                latestLivePoseRef.current = { landmarks: cleanLms, quality };

                const readyToSample =
                  countdownRef.current <= 0 &&
                  vis.ok &&
                  quality.brightness >= 42 &&
                  quality.brightness <= 232 &&
                  quality.stabilityScore >= 40;

                if (readyToSample && now - lastSampleTsRef.current >= 100) {
                  lastSampleTsRef.current = now;
                  bufferRef.current.push({ landmarks: cleanLms, quality });
                } else if (!vis.ok && bufferRef.current.length > 0) {
                  bufferRef.current.pop();
                }

                const prog = Math.min(
                  1,
                  bufferRef.current.length / FRAMES_PER_POSE
                );

                if (ctx) {
                  drawPoseScanOverlay(ctx, canvas.width, canvas.height, rawLms, {
                    mirror: mirrorRef.current,
                    ready: readyToSample,
                    captureProgress: prog,
                  });
                }

                if (bufferRef.current.length >= FRAMES_PER_POSE) {
                  const best = [...bufferRef.current].sort(
                    (a, b) =>
                      b.quality.overallQuality - a.quality.overallQuality
                  )[0];

                  const frameUrl = captureAnalysisFrame(vid);
                  if (frameUrl) visionFramesRef.current[spec.id] = frameUrl;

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
                    setLiveHint(`Get ready (${countdownRef.current}s)...`);
                  } else if (readyToSample) {
                    setLiveHint("Hold steady...");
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
              ? "Camera permission denied. Allow access or use Capture / Upload Views."
              : err.message
            : "Could not start camera.";
        setErrorMsg(message);
        setStatus("error");
      }
    },
    [applyTorchToStream, facingMode, finalizeScan, stopCamera, torchEnabled, triggerStepCountdown]
  );

  /**
   * Multi-view photo capture/upload handler for Front, Side, and Back body views.
   */
  const handlePosePhotoUpload = async (
    angle: PhysiqueCaptureAngle,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setProcessingSlot(angle);

    try {
      const { landmarker, delegate } = await getPoseLandmarker();
      setDelegateUsed(delegate);

      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not load image."));
        img.src = url;
      });

      const off = document.createElement("canvas");
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      off.width = Math.round(img.width * scale);
      off.height = Math.round(img.height * scale);
      const ctx = off.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.drawImage(img, 0, 0, off.width, off.height);

      const result = landmarker.detectForVideo(off, performance.now());
      const rawLms = result.landmarks?.[0] as NormalizedLandmark[] | undefined;
      if (!rawLms || rawLms.length < 25) {
        URL.revokeObjectURL(url);
        throw new Error(
          `Upper body not detected in ${angle} photo. Ensure shoulders, arms, and hips are visible.`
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

      const captured: CapturedPhysiqueAngle = {
        angle,
        capturedAt: new Date().toISOString(),
        framesEvaluated: 1,
        bestFrameQuality: quality,
        landmarks: rawLms.map((p) => ({
          x: p.x,
          y: p.y,
          z: p.z,
          visibility: p.visibility,
        })),
      };

      const frameUrl = captureAnalysisFrame(img);
      if (frameUrl) visionFramesRef.current[angle] = frameUrl;

      setCapturedAngles((prev) => ({ ...prev, [angle]: captured }));
      setSlotPreviews((prev) => ({ ...prev, [angle]: url }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not process photo.");
    } finally {
      setProcessingSlot(null);
      e.target.value = "";
    }
  };

  const removeSlot = (angle: PhysiqueCaptureAngle) => {
    delete visionFramesRef.current[angle];
    setCapturedAngles((prev) => {
      const next = { ...prev };
      delete next[angle];
      return next;
    });
    setSlotPreviews((prev) => {
      if (prev[angle]) URL.revokeObjectURL(prev[angle]!);
      const next = { ...prev };
      delete next[angle];
      return next;
    });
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
      {/* Header & Mode Switcher */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border ${
          isFullscreen
            ? "bg-slate-900/90 border-slate-700 text-white"
            : "bg-white border-[#E8EAED] shadow-xs"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              className={`text-base sm:text-lg font-bold ${
                isFullscreen ? "text-white" : "text-[#202124]"
              }`}
            >
              {inputMode === "photos"
                ? `Multi-Angle Body Photos (${capturedCount}/3)`
                : status === "scanning"
                  ? `Step ${currentStepIdx + 1}/3 · ${currentSpec.label}`
                  : "3-Angle Physique & Posture Scan"}
            </h2>
            {status === "scanning" && inputMode === "live" && (
              <p
                className={`text-xs mt-0.5 ${
                  isFullscreen ? "text-slate-300" : "text-[#5F6368]"
                }`}
              >
                {currentSpec.instruction}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Always-available Flashlight & Voice Coach toggles */}
            <button
              type="button"
              onClick={toggleTorch}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                torchEnabled
                  ? "bg-[#FBBC04] border-[#FBBC04] text-[#202124]"
                  : "bg-white/[0.06] border-white/15 text-[#CBD5E1] hover:border-white/30"
              }`}
            >
              {torchEnabled ? (
                <Flashlight className="w-3.5 h-3.5" />
              ) : (
                <FlashlightOff className="w-3.5 h-3.5" />
              )}
              <span>{torchEnabled ? "Flash On" : "Flashlight"}</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                voiceEnabled
                  ? "bg-[#34D399]/20 border-[#34D399]/50 text-[#5EEAD4]"
                  : "bg-white/[0.06] border-white/15 text-[#94A3B8]"
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {voiceEnabled ? "Voice On" : "Muted"}
              </span>
            </button>

            {status !== "scanning" && (
              <div className="inline-flex p-0.5 rounded-full bg-[#F1F3F4] border border-[#E8EAED] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setInputMode("live")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full cursor-pointer transition-all ${
                    inputMode === "live"
                      ? "bg-[#34A853] text-white shadow-2xs"
                      : "text-[#5F6368]"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Live Scan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStatus("idle");
                    setInputMode("photos");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full cursor-pointer transition-all ${
                    inputMode === "photos"
                      ? "bg-[#34A853] text-white shadow-2xs"
                      : "text-[#5F6368]"
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Capture / Upload Views
                </button>
              </div>
            )}

            {status === "scanning" && (
              <>
                <button
                  type="button"
                  onClick={() => triggerStepCountdown(5)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FEF3E6] text-[#D95D0B] hover:bg-[#FDE6CC] cursor-pointer"
                >
                  <Timer className="w-3.5 h-3.5" />
                  +5s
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
              </>
            )}
          </div>
        </div>

        {inputMode === "live" && (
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
                    <span>{step.shortLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && inputMode === "photos" && (
        <div className="p-3.5 rounded-2xl bg-[#FCE8E6] border border-[#FAD2CF] text-xs font-semibold text-[#C5221F]">
          {errorMsg}
        </div>
      )}

      {/* MODE 1: Multi-View Photo Capture / Upload */}
      {inputMode === "photos" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {PHYSIQUE_STEPS.map((spec) => {
              const captured = capturedAngles[spec.id];
              const preview = slotPreviews[spec.id];
              const busy = processingSlot === spec.id;
              return (
                <div
                  key={spec.id}
                  className={`fit-card p-4 flex flex-col justify-between gap-3 ${
                    captured ? "border-[#34A853] bg-[#F4FBF6]/50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#202124]">
                      {spec.label}
                    </span>
                    {captured ? (
                      <button
                        type="button"
                        onClick={() => removeSlot(spec.id)}
                        className="p-1 text-[#70757A] hover:text-[#EA4335] cursor-pointer"
                        aria-label={`Remove ${spec.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>

                  <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex items-center justify-center">
                    {busy ? (
                      <div className="w-8 h-8 rounded-full border-3 border-[#E6F4EA] border-t-[#34A853] animate-spin" />
                    ) : preview ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview}
                          alt={spec.label}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-[#34A853] text-white flex items-center justify-center shadow-sm">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-4 text-[#70757A]">
                        <ImagePlus className="w-7 h-7 mx-auto mb-1.5 opacity-70" />
                        <span className="text-xs font-medium block">
                          {spec.label}
                        </span>
                      </div>
                    )}
                  </div>

                  <label className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#E6F4EA] hover:bg-[#CEEAD6] text-[#137333] text-xs font-semibold cursor-pointer transition-colors">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{captured ? "Retake / Replace" : "Take / Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePosePhotoUpload(spec.id, e)}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 fit-card p-4">
            <span className="text-xs text-[#5F6368]">
              {capturedCount > 0
                ? `${capturedCount} of 3 body views ready.`
                : "Capture or upload Front, Side, and Back views."}
            </span>
            <button
              type="button"
              disabled={capturedCount === 0 || saving}
              onClick={() => finalizeScan(capturedAngles, delegateUsed)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {saving
                ? "Analyzing..."
                : `Analyze ${capturedCount || 1} Body View${capturedCount === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      ) : (
        /* MODE 2: Live Guided Camera Scan */
        <div className="max-w-3xl mx-auto w-full">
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

            {status === "scanning" && torchEnabled && !hasHardwareTorch && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 rounded-3xl border-[18px] border-white/90 shadow-[inset_0_0_50px_rgba(255,255,255,0.85)]"
              />
            )}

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
                    {poseDetected ? "Body Locked" : "Step Back"}
                  </div>

                  {profile?.heightCm && (
                    <div className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-900/75 text-white backdrop-blur-md">
                      {profile.heightCm} cm
                    </div>
                  )}
                </div>

                {countdown > 0 && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-24 h-24 rounded-full bg-slate-900/75 backdrop-blur-md text-white flex flex-col items-center justify-center border-4 border-[#34A853]">
                      <span className="text-4xl font-extrabold leading-none">
                        {countdown}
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
                  <div className="max-w-sm space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FCE8E6] text-[#EA4335] flex items-center justify-center">
                      <VideoOff className="w-7 h-7" />
                    </div>
                    <p className="text-xs sm:text-sm text-[#5F6368]">
                      {errorMsg}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="px-5 py-2.5 rounded-full bg-[#34A853] text-white text-sm font-semibold hover:bg-[#2B8A44] cursor-pointer"
                      >
                        Retry Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode("photos")}
                        className="px-5 py-2.5 rounded-full bg-white border border-[#DADCE0] text-[#202124] text-sm font-semibold cursor-pointer"
                      >
                        Upload Views
                      </button>
                    </div>
                  </div>
                ) : status === "loading_model" ||
                  status === "requesting_camera" ||
                  saving ? (
                  <div className="space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#E6F4EA] border-t-[#34A853] animate-spin" />
                    <p className="text-sm font-semibold text-[#202124]">
                      {saving ? "Calculating physique rating..." : statusMsg}
                    </p>
                  </div>
                ) : (
                  <div className="max-w-sm space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-3xl bg-[#34A853] text-white flex items-center justify-center shadow-md">
                      <Activity className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-bold text-[#202124]">
                      3-Angle Physique Scan
                    </h3>
                    <button
                      type="button"
                      onClick={toggleTorch}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        torchEnabled
                          ? "bg-[#FBBC04]/20 border-[#FBBC04] text-[#FCD34D]"
                          : "bg-white/[0.06] border-white/15 text-[#CBD5E1] hover:border-white/30"
                      }`}
                    >
                      {torchEnabled ? (
                        <Flashlight className="w-3.5 h-3.5" />
                      ) : (
                        <FlashlightOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Flashlight / Fill Light: {torchEnabled ? "ON" : "OFF"}
                      </span>
                    </button>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-sm font-semibold shadow-sm cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        Start Live Scan
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode("photos")}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-[#3C4043] text-sm font-semibold cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4 text-[#34A853]" />
                        Take / Upload Views
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {status === "scanning" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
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

              <div className="flex items-center gap-2">
                {poseDetected && (
                  <button
                    type="button"
                    onClick={commitManualLiveSnap}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Snap {currentSpec.shortLabel}
                  </button>
                )}
                {capturedCount > 0 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => finalizeScan(capturedAngles, delegateUsed)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#202124] hover:bg-black text-white text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Finish ({capturedCount}/3)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
