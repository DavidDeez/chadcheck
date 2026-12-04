import { FacialCaptureAngle, HeadPose, NormalizedLandmark } from "@/types";

export interface AngleTargetSpec {
  id: FacialCaptureAngle;
  label: string;
  shortLabel: string;
  instruction: string;
  yawRange: [number, number];
  pitchRange: [number, number];
  maxRoll: number;
}

/**
 * All 7 required multi-angle facial capture positions.
 * Convention (mirrored selfie view):
 *  - yaw < 0: user turns head to their left
 *  - yaw > 0: user turns head to their right
 *  - pitch > 0: user tilts chin slightly upward
 *  - pitch < 0: user tilts chin slightly downward
 */
export const FACIAL_ANGLE_SPECS: AngleTargetSpec[] = [
  {
    id: "front",
    label: "Front-Facing View",
    shortLabel: "Front",
    instruction: "Look straight into the camera with a neutral, relaxed expression.",
    yawRange: [-9, 9],
    pitchRange: [-9, 9],
    maxRoll: 10,
  },
  {
    id: "left_three_quarter",
    label: "Left Three-Quarter View",
    shortLabel: "Left 3/4",
    instruction: "Slowly turn your head about 30° to your left while keeping eyes level.",
    yawRange: [-42, -16],
    pitchRange: [-14, 14],
    maxRoll: 15,
  },
  {
    id: "left_profile",
    label: "Left Profile",
    shortLabel: "Left Profile",
    instruction: "Turn further to your left (~50–70°) so your left profile is clearly visible.",
    yawRange: [-85, -42],
    pitchRange: [-16, 16],
    maxRoll: 18,
  },
  {
    id: "right_three_quarter",
    label: "Right Three-Quarter View",
    shortLabel: "Right 3/4",
    instruction: "Slowly turn your head about 30° to your right while keeping eyes level.",
    yawRange: [16, 42],
    pitchRange: [-14, 14],
    maxRoll: 15,
  },
  {
    id: "right_profile",
    label: "Right Profile",
    shortLabel: "Right Profile",
    instruction: "Turn further to your right (~50–70°) so your right profile is clearly visible.",
    yawRange: [42, 85],
    pitchRange: [-16, 16],
    maxRoll: 18,
  },
  {
    id: "tilt_up",
    label: "Slight Upward Tilt",
    shortLabel: "Tilt Up",
    instruction: "Face forward and gently lift your chin upward (~15°).",
    yawRange: [-13, 13],
    pitchRange: [11, 34],
    maxRoll: 12,
  },
  {
    id: "tilt_down",
    label: "Slight Downward Tilt",
    shortLabel: "Tilt Down",
    instruction: "Face forward and gently tuck your chin downward (~15°).",
    yawRange: [-13, 13],
    pitchRange: [-34, -11],
    maxRoll: 12,
  },
];

/**
 * Extracts yaw, pitch, and roll (in degrees) from MediaPipe's 4x4 column-major
 * facialTransformationMatrixes[0].data. Falls back to geometric landmark estimation
 * when transformation matrices are unavailable.
 */
export function estimateHeadPose(
  matrixData: number[] | Float32Array | undefined,
  landmarks: NormalizedLandmark[]
): HeadPose {
  if (matrixData && matrixData.length >= 16) {
    // MediaPipe outputs a column-major 4x4 affine matrix
    const r00 = matrixData[0];
    const r10 = matrixData[1];
    const r20 = matrixData[2];
    const r01 = matrixData[4];
    const r11 = matrixData[5];
    const r21 = matrixData[6];
    const r02 = matrixData[8];
    const r12 = matrixData[9];
    const r22 = matrixData[10];

    const radToDeg = 180 / Math.PI;
    // Decompose rotation matrix:
    // yaw around Y, pitch around X, roll around Z
    const sy = Math.hypot(r00, r10);
    let pitchRad: number;
    let yawRad: number;
    let rollRad: number;

    if (sy > 1e-6) {
      pitchRad = Math.atan2(r21, r22);
      yawRad = Math.atan2(-r20, sy);
      rollRad = Math.atan2(r10, r00);
    } else {
      pitchRad = Math.atan2(-r12, r11);
      yawRad = Math.atan2(-r20, sy);
      rollRad = 0;
    }

    // Sign convention calibrated for user-facing mirrored webcam:
    // turning user's head left => negative yaw; lifting chin => positive pitch
    const yaw = Math.round(yawRad * radToDeg * 10) / 10;
    const pitch = Math.round(-pitchRad * radToDeg * 10) / 10;
    const roll = Math.round(rollRad * radToDeg * 10) / 10;

    return { yaw, pitch, roll };
  }

  // Fallback geometric head pose from canonical MediaPipe landmarks
  // 1: nose tip, 33: right eye outer, 263: left eye outer, 10: forehead, 152: chin
  const nose = landmarks[1];
  const rightEye = landmarks[33];
  const leftEye = landmarks[263];
  const forehead = landmarks[10];
  const chin = landmarks[152];

  if (!nose || !rightEye || !leftEye || !forehead || !chin) {
    return { yaw: 0, pitch: 0, roll: 0 };
  }

  const eyeMidX = (rightEye.x + leftEye.x) / 2;
  const eyeMidY = (rightEye.y + leftEye.y) / 2;
  const eyeDist = Math.max(0.01, Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y));

  // Horizontal displacement of nose tip relative to eye midpoint approximates yaw
  const yaw = Math.round(((nose.x - eyeMidX) / eyeDist) * 85 * 10) / 10;

  // Vertical displacement of nose relative to eye-chin axis approximates pitch
  const faceHeight = Math.max(0.01, chin.y - forehead.y);
  const expectedNoseY = eyeMidY + faceHeight * 0.24;
  const pitch = Math.round(((expectedNoseY - nose.y) / faceHeight) * 95 * 10) / 10;

  // Eye line slope gives roll
  const roll =
    Math.round(
      (Math.atan2(leftEye.y - rightEye.y, leftEye.x - rightEye.x) * 180) /
        Math.PI *
        10
    ) / 10;

  return { yaw, pitch, roll };
}

/**
 * Checks whether the current head pose satisfies the requested angle target,
 * and returns a clear real-time coaching prompt if not yet aligned.
 */
export function evaluatePoseAlignment(
  pose: HeadPose,
  target: AngleTargetSpec
): { aligned: boolean; hint: string } {
  const [minYaw, maxYaw] = target.yawRange;
  const [minPitch, maxPitch] = target.pitchRange;

  if (Math.abs(pose.roll) > target.maxRoll) {
    return {
      aligned: false,
      hint: pose.roll > 0 ? "Level your head (tilt slightly left)" : "Level your head (tilt slightly right)",
    };
  }

  if (pose.yaw < minYaw) {
    return {
      aligned: false,
      hint: target.id.startsWith("left")
        ? "Turn slightly back toward center"
        : "Turn your head further to your right",
    };
  }
  if (pose.yaw > maxYaw) {
    return {
      aligned: false,
      hint: target.id.startsWith("right")
        ? "Turn slightly back toward center"
        : "Turn your head further to your left",
    };
  }

  if (pose.pitch < minPitch) {
    return {
      aligned: false,
      hint: "Lift your chin slightly upward",
    };
  }
  if (pose.pitch > maxPitch) {
    return {
      aligned: false,
      hint: "Lower your chin slightly downward",
    };
  }

  return {
    aligned: true,
    hint: "Perfect angle — hold steady",
  };
}
