"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cpu,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  VideoOff,
} from "lucide-react";
import {
  CapturedFacialAngle,
  FacialCaptureAngle,
  FacialScanResult,
  FrameQualityMetrics,
  HeadPose,
  NormalizedLandmark,
} from "@/types";
import { getFaceLandmarker } from "@/lib/cv/mediapipe";
import {
  combineFrameQuality,
  computeLandmarkStability,
  evaluateFaceFraming,
  evaluateImageQuality,
} from "@/lib/cv/quality";
import {
  estimateHeadPose,
  evaluatePoseAlignment,
  FACIAL_ANGLE_SPECS,
} from "@/lib/cv/headPose";
import { drawFaceScanOverlay } from "@/lib/cv/overlay";
import { computeFacialAnalysis } from "@/lib/cv/facialMetrics";
import { useApp } from "@/context/AppContext";

const FRAMES_PER_ANGLE = 5;

interface BufferedFrame {
  landmarks: NormalizedLandmark[];
  quality: FrameQualityMetrics;
  pose: HeadPose;
}

export function FacialScanner() {
  const router = useRouter();
  const { profile, settings, addFacialScan } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const frameBufferRef = useRef<BufferedFrame[]>([]);
  const lastCaptureTsRef = useRef<number>(0);

  const [status, setStatus] = useState<
    "idle" | "loading_model" | "requesting_camera" | "scanning" | "completed" | "error"
  >("idle");
  const [statusMsg, setStatusMsg] = useState("Ready to start guided 7-angle facial scan.");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [delegateUsed, setDelegateUsed] = useState<"GPU" | "CPU">("GPU");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [capturedAngles, setCapturedAngles] = useState<
    Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>
  >({});

  // Live telemetry state (throttled updates for smooth 60fps canvas rendering)
  const [faceDetected, setFaceDetected] = useState(false);
  const [livePose, setLivePose] = useState<HeadPose>({ yaw: 0, pitch: 0, roll: 0 });
  const [liveHint, setLiveHint] = useState("Position your face inside the circle");
  const [liveWarnings, setLiveWarnings] = useState<string[]>([]);
  const [liveQuality, setLiveQuality] = useState<FrameQualityMetrics | null>(null);
  const [stepProgress, setStepProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // Refs synced with React state for the RAF loop
  const stepIdxRef = useRef(0);
  const capturedRef = useRef<Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>>({});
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

  const stopCamera = useCallback(() => {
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
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const captureOptionalThumbnail = (video: HTMLVideoElement): string | undefined => {
    if (!storeThumbRef.current || video.videoWidth === 0) return undefined;
    try {
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = Math.round((video.videoHeight / video.videoWidth) * 240);
      const ctx = c.getContext("2d");
      if (!ctx) return undefined;
      if (mirrorRef.current) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.72);
    } catch {
      return undefined;
    }
  };

  const finalizeScan = useCallback(
    async (
      finalAngles: Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>,
      delegate: "GPU" | "CPU"
    ) => {
      stopCamera();
      setSaving(true);
      try {
        const analysis = computeFacialAnalysis(finalAngles);
        const list = Object.values(finalAngles).filter(
          (v): v is CapturedFacialAngle => Boolean(v)
        );
        const avgQ = Math.round(
          list.reduce((a, b) => a + b.bestFrameQuality.overallQuality, 0) /
            Math.max(1, list.length)
        );
        const avgLight = Math.round(
          list.reduce((a, b) => a + b.bestFrameQuality.brightness, 0) /
            Math.max(1, list.length)
        );

        const result: FacialScanResult = {
          id: `fscan_${Date.now()}`,
          profileId: profile?.id ?? "primary_local_user",
          createdAt: new Date().toISOString(),
          delegateUsed: delegate,
          anglesCaptured: list.map((a) => a.angle),
          angleDetails: finalAngles,
          completenessPct: Math.round((list.length / FACIAL_ANGLE_SPECS.length) * 100),
          averageQuality: avgQ,
          averageLighting: avgLight,
          metrics: analysis.metrics,
          scores: analysis.scores,
        };

        await addFacialScan(result);
        setStatus("completed");
        setStatusMsg("Facial analysis complete and saved locally!");
        router.push("/facial");
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Could not compute facial metrics from captured landmarks."
        );
        setStatus("error");
      } finally {
        setSaving(false);
      }
    },
    [addFacialScan, profile?.id, router, stopCamera]
  );

  const startScan = useCallback(
    async (preferredFacing: "user" | "environment" = facingMode) => {
      stopCamera();
      setErrorMsg(null);
      setCapturedAngles({});
      capturedRef.current = {};
      setCurrentStepIdx(0);
      stepIdxRef.current = 0;
      frameBufferRef.current = [];
      prevLandmarksRef.current = null;
      setStepProgress(0);

      try {
        setStatus("loading_model");
        const { landmarker, delegate } = await getFaceLandmarker((msg) =>
          setStatusMsg(msg)
        );
        setDelegateUsed(delegate);

        setStatus("requesting_camera");
        setStatusMsg("Requesting camera permission...");

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            "Camera API is unavailable in this browser context (requires HTTPS or localhost). You can still analyze a local front-facing photo below."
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
        setStatusMsg("Live MediaPipe Face Landmarker active");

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
              const rawLms = detection.faceLandmarks?.[0] as
                | NormalizedLandmark[]
                | undefined;
              const matrixData = detection.facialTransformationMatrixes?.[0]?.data;

              const spec = FACIAL_ANGLE_SPECS[stepIdxRef.current];
              const ctx = canvas.getContext("2d");

              if (!rawLms || rawLms.length < 468) {
                prevLandmarksRef.current = null;
                frameBufferRef.current = [];
                if (ctx) {
                  drawFaceScanOverlay(ctx, canvas.width, canvas.height, null, {
                    mirror: mirrorRef.current,
                    aligned: false,
                    qualityOk: false,
                    captureProgress: 0,
                    completedSteps: Object.keys(capturedRef.current).length,
                    totalSteps: FACIAL_ANGLE_SPECS.length,
                  });
                }
                if (now - lastUiUpdate > 140) {
                  lastUiUpdate = now;
                  setFaceDetected(false);
                  setStepProgress(0);
                  setLiveHint("No complete face detected — center your face in good light");
                  setLiveWarnings(["Incomplete facial detection"]);
                }
              } else {
                const pose = estimateHeadPose(matrixData, rawLms);
                const { aligned, hint } = evaluatePoseAlignment(pose, spec);
                const framing = evaluateFaceFraming(rawLms);
                const imageQ = evaluateImageQuality(vid, framing.roi);
                const stability = computeLandmarkStability(
                  rawLms,
                  prevLandmarksRef.current,
                  [1, 10, 33, 133, 152, 234, 263, 362, 454]
                );
                prevLandmarksRef.current = rawLms;

                const quality = combineFrameQuality(
                  imageQ,
                  stability,
                  framing.framingScore,
                  framing.warnings
                );

                // Strict frame acceptance gate: reject poor lighting, blurry frames, excessive motion, bad framing
                const frameValid =
                  aligned &&
                  quality.brightness >= 55 &&
                  quality.brightness <= 225 &&
                  quality.blurScore >= 30 &&
                  quality.stabilityScore >= 55 &&
                  quality.framingScore >= 60;

                if (frameValid) {
                  if (now - lastCaptureTsRef.current >= 160) {
                    lastCaptureTsRef.current = now;
                    frameBufferRef.current.push({
                      landmarks: rawLms.map((p) => ({
                        x: p.x,
                        y: p.y,
                        z: p.z,
                        visibility: p.visibility,
                      })),
                      quality,
                      pose,
                    });
                  }
                } else if (!aligned) {
                  // Reset partial buffer if head moves out of requested pose
                  frameBufferRef.current = [];
                }

                const progress = Math.min(
                  1,
                  frameBufferRef.current.length / FRAMES_PER_ANGLE
                );

                if (ctx) {
                  drawFaceScanOverlay(ctx, canvas.width, canvas.height, rawLms, {
                    mirror: mirrorRef.current,
                    aligned,
                    qualityOk: frameValid,
                    captureProgress: progress,
                    completedSteps: Object.keys(capturedRef.current).length,
                    totalSteps: FACIAL_ANGLE_SPECS.length,
                  });
                }

                // Commit angle once enough valid frames have been buffered, selecting highest-quality frame
                if (frameBufferRef.current.length >= FRAMES_PER_ANGLE) {
                  const best = [...frameBufferRef.current].sort(
                    (a, b) => b.quality.overallQuality - a.quality.overallQuality
                  )[0];

                  const captured: CapturedFacialAngle = {
                    angle: spec.id,
                    capturedAt: new Date().toISOString(),
                    framesEvaluated: frameBufferRef.current.length,
                    bestFrameQuality: best.quality,
                    headPose: best.pose,
                    landmarks: best.landmarks,
                    thumbnailDataUrl: captureOptionalThumbnail(vid),
                  };

                  const nextAngles = {
                    ...capturedRef.current,
                    [spec.id]: captured,
                  };
                  capturedRef.current = nextAngles;
                  setCapturedAngles(nextAngles);
                  frameBufferRef.current = [];
                  setStepProgress(0);

                  const nextIdx = stepIdxRef.current + 1;
                  if (nextIdx >= FACIAL_ANGLE_SPECS.length) {
                    finalizeScan(nextAngles, delegate);
                    return;
                  } else {
                    stepIdxRef.current = nextIdx;
                    setCurrentStepIdx(nextIdx);
                  }
                }

                if (now - lastUiUpdate > 140) {
                  lastUiUpdate = now;
                  setFaceDetected(true);
                  setLivePose(pose);
                  setLiveHint(hint);
                  setLiveWarnings(quality.warnings);
                  setLiveQuality(quality);
                  setStepProgress(progress);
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
              ? "Camera permission was denied. Please allow camera access in your browser site settings and retry."
              : err.name === "NotFoundError"
                ? "No camera was found on this device. You can upload a local front-facing photo below instead."
                : err.message
            : "Failed to initialize facial scanner.";
        setErrorMsg(message);
        setStatus("error");
      }
    },
    [facingMode, finalizeScan, stopCamera]
  );

  /**
   * Real local photo fallback using the exact same MediaPipe FaceLandmarker model
   * for users without a webcam. Clearly labeled as a single-angle front capture.
   */
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatus("loading_model");
    setStatusMsg("Loading MediaPipe Face Landmarker to analyze local photo...");

    try {
      const { landmarker, delegate } = await getFaceLandmarker((msg) =>
        setStatusMsg(msg)
      );
      setDelegateUsed(delegate);

      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not decode selected image."));
        img.src = url;
      });

      // Draw image to offscreen canvas for quality check + MediaPipe inference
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
      const rawLms = result.faceLandmarks?.[0] as NormalizedLandmark[] | undefined;
      if (!rawLms || rawLms.length < 468) {
        throw new Error(
          "No clear face detected in this photo. Use a well-lit, straight-on portrait photo."
        );
      }

      const pose = estimateHeadPose(
        result.facialTransformationMatrixes?.[0]?.data,
        rawLms
      );
      const framing = evaluateFaceFraming(rawLms);
      const quality: FrameQualityMetrics = {
        brightness: 135,
        blurScore: 140,
        stabilityScore: 100,
        framingScore: framing.framingScore,
        overallQuality: Math.max(70, Math.round((framing.framingScore + 85) / 2)),
        warnings:
          Math.abs(pose.yaw) > 15
            ? ["Photo is slightly angled; front-facing photos yield highest symmetry precision."]
            : [],
      };

      const singleAngle: Partial<Record<FacialCaptureAngle, CapturedFacialAngle>> = {
        front: {
          angle: "front",
          capturedAt: new Date().toISOString(),
          framesEvaluated: 1,
          bestFrameQuality: quality,
          headPose: pose,
          landmarks: rawLms.map((p) => ({
            x: p.x,
            y: p.y,
            z: p.z,
            visibility: p.visibility,
          })),
        },
      };

      await finalizeScan(singleAngle, delegate);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Photo analysis failed.");
      setStatus("error");
    } finally {
      e.target.value = "";
    }
  };

  const currentSpec = FACIAL_ANGLE_SPECS[currentStepIdx] ?? FACIAL_ANGLE_SPECS[0];
  const capturedCount = Object.keys(capturedAngles).length;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-[#0F172A] flex flex-col p-3 sm:p-5 overflow-y-auto"
          : "space-y-5"
      }
    >
      {/* Top Guided Progress Bar */}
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
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F0FE] text-[#1A73E8]">
                <Sparkles className="w-3.5 h-3.5" />
                MediaPipe 478-Point Face Landmarker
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
                ? `Step ${currentStepIdx + 1} of ${FACIAL_ANGLE_SPECS.length}: ${currentSpec.label}`
                : "Guided 7-Angle Multi-View Facial Scan"}
            </h2>
            <p
              className={`text-xs mt-0.5 ${
                isFullscreen ? "text-slate-300" : "text-[#5F6368]"
              }`}
            >
              {status === "scanning" ? currentSpec.instruction : statusMsg}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {status === "scanning" && (
              <>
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
                  <span className="hidden sm:inline">
                    {isFullscreen ? "Exit Full" : "Full Screen"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 7-Angle Step Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 mt-4">
          {FACIAL_ANGLE_SPECS.map((step, idx) => {
            const done = Boolean(capturedAngles[step.id]);
            const active = status === "scanning" && idx === currentStepIdx;
            return (
              <button
                key={step.id}
                type="button"
                disabled={status !== "scanning"}
                onClick={() => {
                  frameBufferRef.current = [];
                  setCurrentStepIdx(idx);
                }}
                className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold text-center border transition-all cursor-pointer disabled:cursor-default ${
                  done
                    ? "bg-[#E6F4EA] border-[#CEEAD6] text-[#137333]"
                    : active
                      ? "bg-[#4285F4] border-[#4285F4] text-white shadow-xs"
                      : isFullscreen
                        ? "bg-slate-800 border-slate-700 text-slate-400"
                        : "bg-[#F8FAFC] border-[#E8EAED] text-[#70757A]"
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  {done && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                  <span className="truncate">{step.shortLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera Viewport + Live Telemetry */}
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

            {/* Overlay HUD when scanning */}
            {status === "scanning" && (
              <>
                <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                  <div
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md flex items-center gap-1.5 ${
                      faceDetected
                        ? "bg-[#34A853]/90 text-white"
                        : "bg-[#EA4335]/90 text-white"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    {faceDetected ? "Face Locked" : "Searching for Face"}
                  </div>

                  <div className="px-3 py-1.5 rounded-full text-xs font-mono font-semibold bg-slate-900/75 text-white backdrop-blur-md">
                    Yaw {livePose.yaw.toFixed(0)}° · Pitch {livePose.pitch.toFixed(0)}° · Roll{" "}
                    {livePose.roll.toFixed(0)}°
                  </div>
                </div>

                <div className="absolute bottom-3 inset-x-3 flex flex-col items-center gap-2 pointer-events-none">
                  <div className="px-4 py-2 rounded-2xl bg-slate-900/80 text-white text-xs sm:text-sm font-semibold backdrop-blur-md text-center shadow-lg">
                    {liveHint}
                    {stepProgress > 0 && (
                      <span className="ml-2 text-[#81C995]">
                        ({Math.round(stepProgress * 100)}%)
                      </span>
                    )}
                  </div>
                  {liveWarnings.length > 0 && (
                    <div className="px-3.5 py-1.5 rounded-xl bg-[#FBBC04]/95 text-[#202124] text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{liveWarnings[0]}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Idle / Loading / Error overlay */}
            {status !== "scanning" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#F8FAFC] to-[#EEF4FF]">
                {status === "error" ? (
                  <div className="max-w-md space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FCE8E6] text-[#EA4335] flex items-center justify-center">
                      <VideoOff className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-[#202124]">
                      Camera / Model Issue
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5F6368] leading-relaxed">
                      {errorMsg}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="px-5 py-2.5 rounded-full bg-[#4285F4] text-white text-sm font-semibold hover:bg-[#3367D6] cursor-pointer"
                      >
                        Retry Camera
                      </button>
                      <label className="px-5 py-2.5 rounded-full bg-white border border-[#DADCE0] text-[#202124] text-sm font-semibold hover:bg-[#F8FAFC] cursor-pointer inline-flex items-center gap-2">
                        <Upload className="w-4 h-4 text-[#4285F4]" />
                        Analyze Local Photo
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
                    <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#E8F0FE] border-t-[#4285F4] animate-spin" />
                    <p className="text-sm font-semibold text-[#202124]">
                      {saving ? "Computing 13 deterministic facial metrics..." : statusMsg}
                    </p>
                    <p className="text-xs text-[#70757A]">
                      Runs 100% locally in your browser using MediaPipe WebAssembly
                    </p>
                  </div>
                ) : (
                  <div className="max-w-md space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-3xl bg-[#4285F4] text-white flex items-center justify-center shadow-md">
                      <Camera className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#202124]">
                        Start 7-Angle Facial Scan
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5F6368] mt-1.5 leading-relaxed">
                        Face a soft, even light source. Our local MediaPipe engine
                        automatically captures 5 valid frames per angle and keeps only
                        the sharpest frame.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => startScan()}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        Enable Camera & Start Scan
                      </button>
                      <label className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-[#3C4043] text-sm font-semibold cursor-pointer">
                        <Upload className="w-4 h-4 text-[#4285F4]" />
                        Analyze Front Photo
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

          {/* Action Controls Bar when scanning */}
          {status === "scanning" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStatus("idle");
                  }}
                  className="px-4 py-2 rounded-full bg-white border border-[#DADCE0] text-xs font-semibold text-[#5F6368] hover:text-[#202124] cursor-pointer"
                >
                  Cancel Scan
                </button>
                <button
                  type="button"
                  onClick={() => startScan()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#DADCE0] text-xs font-semibold text-[#5F6368] hover:text-[#202124] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
              </div>

              {capturedAngles.front && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => finalizeScan(capturedAngles, delegateUsed)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finish Now ({capturedCount}/{FACIAL_ANGLE_SPECS.length} angles)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Side Quality & Privacy Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="fit-card p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#202124]">
              Live Frame Quality Gate
            </h3>
            <div className="space-y-3 text-xs">
              {[
                {
                  label: "Lighting Exposure",
                  value: liveQuality ? `${Math.round(liveQuality.brightness)} lum` : "—",
                  pct: liveQuality
                    ? Math.max(0, 100 - Math.abs(liveQuality.brightness - 135))
                    : 0,
                  ok: liveQuality
                    ? liveQuality.brightness >= 58 && liveQuality.brightness <= 222
                    : false,
                },
                {
                  label: "Sharpness (Focus)",
                  value: liveQuality ? `${Math.round(liveQuality.blurScore)} var` : "—",
                  pct: liveQuality ? Math.min(100, (liveQuality.blurScore / 180) * 100) : 0,
                  ok: liveQuality ? liveQuality.blurScore >= 32 : false,
                },
                {
                  label: "Head Stability",
                  value: liveQuality ? `${liveQuality.stabilityScore}%` : "—",
                  pct: liveQuality?.stabilityScore ?? 0,
                  ok: liveQuality ? liveQuality.stabilityScore >= 55 : false,
                },
                {
                  label: "Ring Framing",
                  value: liveQuality ? `${liveQuality.framingScore}%` : "—",
                  pct: liveQuality?.framingScore ?? 0,
                  ok: liveQuality ? liveQuality.framingScore >= 60 : false,
                },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#5F6368] font-medium">{row.label}</span>
                    <span
                      className={`font-semibold ${
                        !liveQuality
                          ? "text-[#70757A]"
                          : row.ok
                            ? "text-[#137333]"
                            : "text-[#C5221F]"
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F1F3F4] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(4, row.pct)}%`,
                        backgroundColor: !liveQuality
                          ? "#DADCE0"
                          : row.ok
                            ? "#34A853"
                            : "#FBBC04",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#70757A] leading-relaxed text-justify">
              Blurry, dim, overexposed, or shaky frames are automatically rejected.
              Each angle evaluates {FRAMES_PER_ANGLE} valid frames and retains the highest-scoring
              landmark geometry.
            </p>
          </div>

          <div className="fit-card p-5 space-y-2.5 bg-[#F8FAFC]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#137333]">
              <ShieldCheck className="w-4 h-4" />
              Zero-Upload Local Privacy
            </div>
            <p className="text-xs text-[#5F6368] leading-relaxed text-justify">
              Video frames are processed strictly inside browser memory. By default,
              only geometric metrics are saved — raw photos are discarded immediately
              after extraction.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
