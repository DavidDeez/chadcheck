"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  VideoOff,
  Volume2,
  VolumeX,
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
  GuidanceDirection,
} from "@/lib/cv/headPose";
import {
  blendFacialScoresWithVision,
  captureAnalysisFrame,
  requestVisionAnalysis,
} from "@/lib/ai/vision";
import { speakCoach, stopVoiceCoach } from "@/lib/cv/voice";
import { drawFaceScanOverlay } from "@/lib/cv/overlay";
import { computeFacialAnalysis } from "@/lib/cv/facialMetrics";
import { useApp } from "@/context/AppContext";

const FRAMES_PER_ANGLE = 3;

interface BufferedFrame {
  landmarks: NormalizedLandmark[];
  quality: FrameQualityMetrics;
  pose: HeadPose;
}

export function FacialScanner() {
  const router = useRouter();
  const { profile, settings, isAdmin, addFacialScan } = useApp();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const frameBufferRef = useRef<BufferedFrame[]>([]);
  const lastCaptureTsRef = useRef<number>(0);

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
    Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>
  >({});

  // Session-only preview URLs for multi-view photo uploads (discarded on unmount)
  const [slotPreviews, setSlotPreviews] = useState<
    Partial<Record<FacialCaptureAngle, string>>
  >({});
  const [processingSlot, setProcessingSlot] =
    useState<FacialCaptureAngle | null>(null);

  const [faceDetected, setFaceDetected] = useState(false);
  const [livePose, setLivePose] = useState<HeadPose>({ yaw: 0, pitch: 0, roll: 0 });
  const [liveHint, setLiveHint] = useState("Center your face in the ring");
  const [liveDirection, setLiveDirection] = useState<GuidanceDirection>("aligned");
  const [liveWarnings, setLiveWarnings] = useState<string[]>([]);
  const [liveQuality, setLiveQuality] = useState<FrameQualityMetrics | null>(null);
  const [stepProgress, setStepProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  const stepIdxRef = useRef(0);
  const capturedRef = useRef<
    Partial<Record<FacialCaptureAngle, CapturedFacialAngle>>
  >({});
  const mirrorRef = useRef(true);
  const voiceRef = useRef(true);
  const storeThumbRef = useRef(settings.privacy.storeScanThumbnails);
  const latestLiveFrameRef = useRef<BufferedFrame | null>(null);
  const visionFramesRef = useRef<Partial<Record<FacialCaptureAngle, string>>>(
    {}
  );

  useEffect(() => {
    voiceRef.current = voiceEnabled;
    if (!voiceEnabled) stopVoiceCoach();
  }, [voiceEnabled]);

  useEffect(() => {
    stepIdxRef.current = currentStepIdx;
    if (status === "scanning") {
      const spec = FACIAL_ANGLE_SPECS[currentStepIdx];
      if (spec) {
        setLiveDirection(spec.defaultDirection);
        speakCoach(spec.voicePrompt, { enabled: voiceRef.current, force: true });
      }
    }
  }, [currentStepIdx, status]);

  useEffect(() => {
    capturedRef.current = capturedAngles;
  }, [capturedAngles]);

  useEffect(() => {
    mirrorRef.current = facingMode === "user";
  }, [facingMode]);

  useEffect(() => {
    storeThumbRef.current = settings.privacy.storeScanThumbnails;
  }, [settings.privacy.storeScanThumbnails]);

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
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const captureOptionalThumbnail = (
    video: HTMLVideoElement
  ): string | undefined => {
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
      setErrorMsg(null);
      try {
        const gender = profile?.gender ?? "male";
        const analysis = computeFacialAnalysis(finalAngles, gender);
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

        let finalScores = analysis.scores;
        let visionReview = undefined;

        const preferredAngles: FacialCaptureAngle[] = [
          "front",
          visionFramesRef.current.left_three_quarter
            ? "left_three_quarter"
            : "left_profile",
          visionFramesRef.current.right_three_quarter
            ? "right_three_quarter"
            : "right_profile",
        ];
        const visionImages: { angle: string; dataUrl: string }[] = [];
        for (const a of preferredAngles) {
          const dataUrl = visionFramesRef.current[a];
          if (dataUrl) {
            visionImages.push({ angle: a, dataUrl });
          }
        }
        if (visionImages.length === 0) {
          for (const [angleKey, dataUrl] of Object.entries(
            visionFramesRef.current
          )) {
            if (dataUrl && visionImages.length < 3) {
              visionImages.push({ angle: angleKey, dataUrl });
            }
          }
        }

        if (visionImages.length > 0) {
          setStatusMsg("Running Vision AI visual assessment...");
          const rawReview = await requestVisionAnalysis({
            mode: "facial",
            gender,
            images: visionImages,
            geometrySummary: {
              facialAesthetics: analysis.scores.facialAesthetics,
              facialHarmony: analysis.scores.facialHarmony,
              facialSymmetry: analysis.scores.facialSymmetry,
              groomingPresentation: analysis.scores.groomingPresentation,
            },
          });
          if (rawReview) {
            const blended = blendFacialScoresWithVision(
              analysis.scores,
              rawReview
            );
            finalScores = blended.scores;
            visionReview = blended.review;
          }
        }
        visionFramesRef.current = {};

        const result: FacialScanResult = {
          id: `fscan_${Date.now()}`,
          profileId: profile?.id ?? "primary_local_user",
          createdAt: new Date().toISOString(),
          delegateUsed: delegate,
          anglesCaptured: list.map((a) => a.angle),
          angleDetails: finalAngles,
          completenessPct: Math.round(
            (list.length / FACIAL_ANGLE_SPECS.length) * 100
          ),
          averageQuality: avgQ,
          averageLighting: avgLight,
          metrics: analysis.metrics,
          scores: finalScores,
          visionReview,
        };

        await addFacialScan(result);
        setStatus("completed");
        router.push("/facial");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not analyze facial views."
        );
        setStatus("error");
      } finally {
        setSaving(false);
      }
    },
    [addFacialScan, profile?.gender, profile?.id, router, stopCamera]
  );

  const commitManualLiveSnap = () => {
    const frame = latestLiveFrameRef.current;
    if (!frame) return;
    const spec = FACIAL_ANGLE_SPECS[stepIdxRef.current];
    const vid = videoRef.current;
    if (vid) {
      const frameUrl = captureAnalysisFrame(vid);
      if (frameUrl) visionFramesRef.current[spec.id] = frameUrl;
    }
    const captured: CapturedFacialAngle = {
      angle: spec.id,
      capturedAt: new Date().toISOString(),
      framesEvaluated: 1,
      bestFrameQuality: frame.quality,
      headPose: frame.pose,
      landmarks: frame.landmarks,
      thumbnailDataUrl: vid ? captureOptionalThumbnail(vid) : undefined,
    };
    const nextAngles = { ...capturedRef.current, [spec.id]: captured };
    capturedRef.current = nextAngles;
    setCapturedAngles(nextAngles);
    frameBufferRef.current = [];
    setStepProgress(0);

    const nextIdx = stepIdxRef.current + 1;
    if (nextIdx >= FACIAL_ANGLE_SPECS.length) {
      finalizeScan(nextAngles, delegateUsed);
    } else {
      stepIdxRef.current = nextIdx;
      setCurrentStepIdx(nextIdx);
    }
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
      frameBufferRef.current = [];
      prevLandmarksRef.current = null;
      latestLiveFrameRef.current = null;
      setStepProgress(0);

      try {
        setStatus("loading_model");
        setStatusMsg("Preparing scanner...");
        const { landmarker, delegate } = await getFaceLandmarker();
        setDelegateUsed(delegate);

        setStatus("requesting_camera");
        setStatusMsg("Requesting camera access...");

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            "Camera unavailable. Switch to Capture / Upload Views to take or upload photos."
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

        let lastUiUpdate = 0;
        let lastQualityEval = 0;
        let cachedImageQ = { brightness: 130, blurScore: 100, warnings: [] as string[] };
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
              const rawLms = detection.faceLandmarks?.[0] as
                | NormalizedLandmark[]
                | undefined;
              const matrixData =
                detection.facialTransformationMatrixes?.[0]?.data;

              const spec = FACIAL_ANGLE_SPECS[stepIdxRef.current];
              const ctx = canvas.getContext("2d");

              if (!rawLms || rawLms.length < 468) {
                prevLandmarksRef.current = null;
                latestLiveFrameRef.current = null;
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
                  setLiveHint("Center your face in good light");
                  setLiveWarnings(["Face not detected"]);
                }
              } else {
                const pose = estimateHeadPose(matrixData, rawLms);
                const { aligned, hint, direction } = evaluatePoseAlignment(pose, spec);
                const framing = evaluateFaceFraming(rawLms);
                // Throttle pixel quality check to ~8Hz so mobile camera FPS stays fast
                if (now - lastQualityEval > 125) {
                  lastQualityEval = now;
                  cachedImageQ = evaluateImageQuality(vid, framing.roi);
                }
                const stability = computeLandmarkStability(
                  rawLms,
                  prevLandmarksRef.current,
                  [1, 10, 33, 133, 152, 234, 263, 362, 454]
                );
                prevLandmarksRef.current = rawLms;

                const quality = combineFrameQuality(
                  cachedImageQ,
                  stability,
                  framing.framingScore,
                  framing.warnings
                );

                const cleanLms = rawLms.map((p) => ({
                  x: p.x,
                  y: p.y,
                  z: p.z,
                  visibility: p.visibility,
                }));
                latestLiveFrameRef.current = {
                  landmarks: cleanLms,
                  quality,
                  pose,
                };

                const frameValid =
                  aligned &&
                  quality.brightness >= 42 &&
                  quality.brightness <= 232 &&
                  quality.blurScore >= 18 &&
                  quality.stabilityScore >= 40 &&
                  quality.framingScore >= 45;

                if (frameValid) {
                  if (now - lastCaptureTsRef.current >= 95) {
                    lastCaptureTsRef.current = now;
                    frameBufferRef.current.push({
                      landmarks: cleanLms,
                      quality,
                      pose,
                    });
                  }
                } else if (!aligned && frameBufferRef.current.length > 0) {
                  // Gentle decay instead of resetting all progress on a brief wobble
                  frameBufferRef.current.pop();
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

                if (frameBufferRef.current.length >= FRAMES_PER_ANGLE) {
                  const best = [...frameBufferRef.current].sort(
                    (a, b) =>
                      b.quality.overallQuality - a.quality.overallQuality
                  )[0];

                  const frameUrl = captureAnalysisFrame(vid);
                  if (frameUrl) visionFramesRef.current[spec.id] = frameUrl;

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
                    speakCoach("Scan complete! Calculating your facial rating.", {
                      enabled: voiceRef.current,
                      force: true,
                    });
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
                  setLiveDirection(direction);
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
              ? "Camera permission denied. Allow camera access or use Capture / Upload Views."
              : err.message
            : "Could not start camera.";
        setErrorMsg(message);
        setStatus("error");
      }
    },
    [applyTorchToStream, facingMode, finalizeScan, stopCamera, torchEnabled]
  );

  /**
   * Multi-view photo capture/upload handler for any of the 7 facial views.
   */
  const handleAnglePhotoUpload = async (
    angle: FacialCaptureAngle,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setProcessingSlot(angle);

    try {
      const { landmarker, delegate } = await getFaceLandmarker();
      setDelegateUsed(delegate);

      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not read image."));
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
      const rawLms = result.faceLandmarks?.[0] as
        | NormalizedLandmark[]
        | undefined;
      if (!rawLms || rawLms.length < 468) {
        URL.revokeObjectURL(url);
        throw new Error(
          `No face detected in that ${angle.replace(/_/g, " ")} photo. Try a clearer, well-lit image.`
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
        overallQuality: Math.max(72, Math.round((framing.framingScore + 86) / 2)),
        warnings: [],
      };

      const captured: CapturedFacialAngle = {
        angle,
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

  const removeSlot = (angle: FacialCaptureAngle) => {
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
      {/* Top Bar + Mode Switch */}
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
                ? `Multi-Angle Facial Photos (${capturedCount}/7)`
                : status === "scanning"
                  ? `Step ${currentStepIdx + 1}/7 · ${currentSpec.label}`
                  : "7-Angle Facial Scan"}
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
              title={
                hasHardwareTorch
                  ? "Toggle camera flashlight"
                  : "Toggle flashlight / screen fill light"
              }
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
                  ? "bg-[#4285F4]/20 border-[#60A5FA]/50 text-[#7AB3FF]"
                  : "bg-white/[0.06] border-white/15 text-[#94A3B8]"
              }`}
              title="Toggle voice guidance"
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
                      ? "bg-[#4285F4] text-white shadow-2xs"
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
                      ? "bg-[#4285F4] text-white shadow-2xs"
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
                  onClick={() => {
                    const next = facingMode === "user" ? "environment" : "user";
                    setFacingMode(next);
                    startScan(next);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F1F3F4] text-[#202124] hover:bg-[#E8EAED] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F1F3F4] text-[#202124] hover:bg-[#E8EAED] cursor-pointer"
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

        {/* 7-Angle Step Chips (in live mode) */}
        {inputMode === "live" && (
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
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {FACIAL_ANGLE_SPECS.map((spec) => {
              const captured = capturedAngles[spec.id];
              const preview = slotPreviews[spec.id];
              const busy = processingSlot === spec.id;
              return (
                <div
                  key={spec.id}
                  className={`fit-card p-3.5 flex flex-col justify-between gap-2.5 ${
                    captured ? "border-[#34A853] bg-[#F4FBF6]/50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#202124] truncate">
                      {spec.shortLabel}
                      {spec.id === "front" && (
                        <span className="text-[#EA4335] ml-0.5">*</span>
                      )}
                    </span>
                    {captured ? (
                      <button
                        type="button"
                        onClick={() => removeSlot(spec.id)}
                        className="p-1 text-[#70757A] hover:text-[#EA4335] cursor-pointer"
                        aria-label={`Remove ${spec.shortLabel}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#F8FAFC] border border-dashed border-[#DADCE0] flex items-center justify-center">
                    {busy ? (
                      <div className="w-7 h-7 rounded-full border-3 border-[#E8F0FE] border-t-[#4285F4] animate-spin" />
                    ) : preview ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview}
                          alt={spec.label}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#34A853] text-white flex items-center justify-center shadow-sm">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-2 text-[#70757A]">
                        <ImagePlus className="w-6 h-6 mx-auto mb-1 opacity-70" />
                        <span className="text-[11px] font-medium block">
                          {spec.shortLabel}
                        </span>
                      </div>
                    )}
                  </div>

                  <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#E8F0FE] hover:bg-[#D2E3FC] text-[#1A73E8] text-xs font-semibold cursor-pointer transition-colors">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{captured ? "Retake / Replace" : "Take / Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleAnglePhotoUpload(spec.id, e)}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 fit-card p-4">
            <span className="text-xs text-[#5F6368]">
              {capturedAngles.front
                ? `${capturedCount} of 7 views ready.`
                : "Capture or upload at least the Front view to analyze."}
            </span>
            <button
              type="button"
              disabled={!capturedAngles.front || saving}
              onClick={() => finalizeScan(capturedAngles, delegateUsed)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {saving
                ? "Analyzing..."
                : `Analyze ${capturedCount || 1} Facial View${capturedCount === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      ) : (
        /* MODE 2: Live Guided Camera Scan */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={isAdmin ? "lg:col-span-8" : "lg:col-span-12 max-w-3xl mx-auto w-full"}>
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

              {/* Front Screen Fill-Light Ring when Light is enabled without rear LED */}
              {status === "scanning" && torchEnabled && !hasHardwareTorch && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 rounded-3xl border-[18px] border-white/90 shadow-[inset_0_0_50px_rgba(255,255,255,0.85)]"
                />
              )}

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
                      {faceDetected ? "Face Locked" : "Align Face"}
                    </div>

                    {isAdmin && (
                      <div className="px-3 py-1.5 rounded-full text-xs font-mono font-semibold bg-slate-900/75 text-white backdrop-blur-md">
                        Yaw {livePose.yaw.toFixed(0)}° · Pitch{" "}
                        {livePose.pitch.toFixed(0)}° · Roll{" "}
                        {livePose.roll.toFixed(0)}°
                      </div>
                    )}
                  </div>

                  {/* Animated Directional Guidance Arrows */}
                  {liveDirection === "left" && (
                    <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-20 flex items-center cc-arrow-left">
                      <div className="flex items-center -space-x-3 px-2.5 py-2 rounded-full bg-[#4285F4]/85 text-white shadow-lg backdrop-blur-sm">
                        <ChevronLeft className="w-7 h-7 stroke-[3]" />
                        <ChevronLeft className="w-7 h-7 stroke-[3] opacity-75" />
                      </div>
                    </div>
                  )}
                  {liveDirection === "right" && (
                    <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center cc-arrow-right">
                      <div className="flex items-center -space-x-3 px-2.5 py-2 rounded-full bg-[#4285F4]/85 text-white shadow-lg backdrop-blur-sm">
                        <ChevronRight className="w-7 h-7 stroke-[3] opacity-75" />
                        <ChevronRight className="w-7 h-7 stroke-[3]" />
                      </div>
                    </div>
                  )}
                  {liveDirection === "up" && (
                    <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 cc-arrow-up">
                      <div className="p-2 rounded-full bg-[#4285F4]/85 text-white shadow-lg backdrop-blur-sm">
                        <ChevronUp className="w-7 h-7 stroke-[3]" />
                      </div>
                    </div>
                  )}
                  {liveDirection === "down" && (
                    <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-20 cc-arrow-down">
                      <div className="p-2 rounded-full bg-[#4285F4]/85 text-white shadow-lg backdrop-blur-sm">
                        <ChevronDown className="w-7 h-7 stroke-[3]" />
                      </div>
                    </div>
                  )}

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

              {status !== "scanning" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#F8FAFC] to-[#EEF4FF]">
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
                          className="px-5 py-2.5 rounded-full bg-[#4285F4] text-white text-sm font-semibold hover:bg-[#3367D6] cursor-pointer"
                        >
                          Retry Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputMode("photos")}
                          className="px-5 py-2.5 rounded-full bg-white border border-[#DADCE0] text-[#202124] text-sm font-semibold hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          Upload Views
                        </button>
                      </div>
                    </div>
                  ) : status === "loading_model" ||
                    status === "requesting_camera" ||
                    saving ? (
                    <div className="space-y-3">
                      <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#E8F0FE] border-t-[#4285F4] animate-spin" />
                      <p className="text-sm font-semibold text-[#202124]">
                        {saving ? "Calculating facial rating..." : statusMsg}
                      </p>
                    </div>
                  ) : (
                    <div className="max-w-sm space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-3xl bg-[#4285F4] text-white flex items-center justify-center shadow-md">
                        <Camera className="w-8 h-8" />
                      </div>
                      <h3 className="text-lg font-bold text-[#202124]">
                        7-Angle Facial Scan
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
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-sm font-semibold shadow-sm cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          Start Live Scan
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputMode("photos")}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-[#3C4043] text-sm font-semibold cursor-pointer"
                        >
                          <ImagePlus className="w-4 h-4 text-[#4285F4]" />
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
                  {faceDetected && (
                    <button
                      type="button"
                      onClick={commitManualLiveSnap}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Snap {currentSpec.shortLabel}
                    </button>
                  )}
                  {capturedAngles.front && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => finalizeScan(capturedAngles, delegateUsed)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#34A853] hover:bg-[#2B8A44] text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Finish ({capturedCount}/7)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Admin-only Frame Telemetry Panel */}
          {isAdmin && (
            <div className="lg:col-span-4 fit-card p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#202124]">
                Frame Quality Telemetry
              </h3>
              <div className="space-y-3 text-xs">
                {[
                  {
                    label: "Lighting",
                    value: liveQuality
                      ? `${Math.round(liveQuality.brightness)} lum`
                      : "—",
                    pct: liveQuality
                      ? Math.max(0, 100 - Math.abs(liveQuality.brightness - 135))
                      : 0,
                    ok: liveQuality
                      ? liveQuality.brightness >= 58 &&
                        liveQuality.brightness <= 222
                      : false,
                  },
                  {
                    label: "Sharpness",
                    value: liveQuality
                      ? `${Math.round(liveQuality.blurScore)} var`
                      : "—",
                    pct: liveQuality
                      ? Math.min(100, (liveQuality.blurScore / 180) * 100)
                      : 0,
                    ok: liveQuality ? liveQuality.blurScore >= 32 : false,
                  },
                  {
                    label: "Stability",
                    value: liveQuality ? `${liveQuality.stabilityScore}%` : "—",
                    pct: liveQuality?.stabilityScore ?? 0,
                    ok: liveQuality ? liveQuality.stabilityScore >= 55 : false,
                  },
                  {
                    label: "Framing",
                    value: liveQuality ? `${liveQuality.framingScore}%` : "—",
                    pct: liveQuality?.framingScore ?? 0,
                    ok: liveQuality ? liveQuality.framingScore >= 60 : false,
                  },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#5F6368] font-medium">
                        {row.label}
                      </span>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
