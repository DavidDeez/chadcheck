import {
  FaceLandmarker,
  FilesetResolver,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";
import { detectWebGLCapability } from "./webgl";

const LOCAL_WASM_PATH = "/mediapipe/wasm";
const CDN_WASM_PATH =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm";

const LOCAL_FACE_MODEL = "/models/face_landmarker.task";
const CDN_FACE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const LOCAL_POSE_MODEL = "/models/pose_landmarker_lite.task";
const CDN_POSE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let faceLandmarkerPromise: Promise<{
  landmarker: FaceLandmarker;
  delegate: "GPU" | "CPU";
}> | null = null;

let poseLandmarkerPromise: Promise<{
  landmarker: PoseLandmarker;
  delegate: "GPU" | "CPU";
}> | null = null;

async function checkAssetAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

async function resolveVisionFileset() {
  const localWasmOk = await checkAssetAvailable(
    `${LOCAL_WASM_PATH}/vision_wasm_internal.wasm`
  );
  if (localWasmOk) {
    try {
      return await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);
    } catch {
      // Fallback to CDN
    }
  }
  return FilesetResolver.forVisionTasks(CDN_WASM_PATH);
}

/**
 * Loads MediaPipe FaceLandmarker in browser with local-first assets,
 * automatic CDN fallback, and automatic GPU -> CPU fallback if WebGL fails.
 */
export async function getFaceLandmarker(
  onStatus?: (msg: string) => void
): Promise<{ landmarker: FaceLandmarker; delegate: "GPU" | "CPU" }> {
  if (faceLandmarkerPromise) return faceLandmarkerPromise;

  faceLandmarkerPromise = (async () => {
    onStatus?.("Initializing MediaPipe WASM vision runtime...");
    const vision = await resolveVisionFileset();

    const localModelOk = await checkAssetAvailable(LOCAL_FACE_MODEL);
    const modelAssetPath = localModelOk ? LOCAL_FACE_MODEL : CDN_FACE_MODEL;
    onStatus?.(
      localModelOk
        ? "Loading local Face Landmarker model..."
        : "Downloading Face Landmarker model from MediaPipe CDN..."
    );

    const webgl = detectWebGLCapability();
    const preferredDelegate: "GPU" | "CPU" = webgl.recommendedDelegate;

    const createWithDelegate = async (delegate: "GPU" | "CPU") =>
      FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate,
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

    try {
      const landmarker = await createWithDelegate(preferredDelegate);
      return { landmarker, delegate: preferredDelegate };
    } catch (primaryErr) {
      if (preferredDelegate === "GPU") {
        onStatus?.("WebGL delegate unavailable — switching to CPU inference...");
        const landmarker = await createWithDelegate("CPU");
        return { landmarker, delegate: "CPU" as const };
      }
      throw primaryErr;
    }
  })().catch((err) => {
    faceLandmarkerPromise = null;
    throw err;
  });

  return faceLandmarkerPromise;
}

/**
 * Loads MediaPipe PoseLandmarker in browser with local-first assets,
 * automatic CDN fallback, and automatic GPU -> CPU fallback.
 */
export async function getPoseLandmarker(
  onStatus?: (msg: string) => void
): Promise<{ landmarker: PoseLandmarker; delegate: "GPU" | "CPU" }> {
  if (poseLandmarkerPromise) return poseLandmarkerPromise;

  poseLandmarkerPromise = (async () => {
    onStatus?.("Initializing MediaPipe WASM vision runtime...");
    const vision = await resolveVisionFileset();

    const localModelOk = await checkAssetAvailable(LOCAL_POSE_MODEL);
    const modelAssetPath = localModelOk ? LOCAL_POSE_MODEL : CDN_POSE_MODEL;
    onStatus?.(
      localModelOk
        ? "Loading local Pose Landmarker model..."
        : "Downloading Pose Landmarker model from MediaPipe CDN..."
    );

    const webgl = detectWebGLCapability();
    const preferredDelegate: "GPU" | "CPU" = webgl.recommendedDelegate;

    const createWithDelegate = async (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate,
        },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

    try {
      const landmarker = await createWithDelegate(preferredDelegate);
      return { landmarker, delegate: preferredDelegate };
    } catch (primaryErr) {
      if (preferredDelegate === "GPU") {
        onStatus?.("WebGL delegate unavailable — switching to CPU inference...");
        const landmarker = await createWithDelegate("CPU");
        return { landmarker, delegate: "CPU" as const };
      }
      throw primaryErr;
    }
  })().catch((err) => {
    poseLandmarkerPromise = null;
    throw err;
  });

  return poseLandmarkerPromise;
}
