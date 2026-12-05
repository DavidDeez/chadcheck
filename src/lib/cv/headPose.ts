import { FacialCaptureAngle, HeadPose, NormalizedLandmark } from "@/types";

export type GuidanceDirection = "left" | "right" | "up" | "down" | "aligned";

export interface AngleTargetSpec {
  id: FacialCaptureAngle;
  label: string;
  shortLabel: string;
  instruction: string;
  voicePrompt: string;
  defaultDirection: GuidanceDirection;
  yawRange: [number, number];
  pitchRange: [number, number];
  maxRoll: number;
}

/**
 * All 7 multi-angle facial capture positions.
 * Verified physical sign convention:
 *  - yaw < 0: user turns head toward their physical LEFT
 *  - yaw > 0: user turns head toward their physical RIGHT
 *  - pitch > 0: user tilts chin UPWARD
 *  - pitch < 0: user tilts chin DOWNWARD
 */
export const FACIAL_ANGLE_SPECS: AngleTargetSpec[] = [
  {
    id: "front",
    label: "Front-Facing View",
    shortLabel: "Front",
    instruction: "Look straight into the camera.",
    voicePrompt: "Look straight ahead into the camera.",
    defaultDirection: "aligned",
    yawRange: [-14, 14],
    pitchRange: [-14, 14],
    maxRoll: 14,
  },
  {
    id: "left_three_quarter",
    label: "Left Three-Quarter View",
    shortLabel: "Left 3/4",
    instruction: "Turn your head ~30° to your left.",
    voicePrompt: "Turn your head slightly to your left.",
    defaultDirection: "left",
    yawRange: [-46, -14],
    pitchRange: [-18, 18],
    maxRoll: 18,
  },
  {
    id: "left_profile",
    label: "Left Profile",
    shortLabel: "Left Profile",
    instruction: "Turn further to your left for your left profile.",
    voicePrompt: "Turn further to your left for your left profile.",
    defaultDirection: "left",
    yawRange: [-88, -36],
    pitchRange: [-20, 20],
    maxRoll: 20,
  },
  {
    id: "right_three_quarter",
    label: "Right Three-Quarter View",
    shortLabel: "Right 3/4",
    instruction: "Turn your head ~30° to your right.",
    voicePrompt: "Now turn your head slightly to your right.",
    defaultDirection: "right",
    yawRange: [14, 46],
    pitchRange: [-18, 18],
    maxRoll: 18,
  },
  {
    id: "right_profile",
    label: "Right Profile",
    shortLabel: "Right Profile",
    instruction: "Turn further to your right for your right profile.",
    voicePrompt: "Turn further to your right for your right profile.",
    defaultDirection: "right",
    yawRange: [36, 88],
    pitchRange: [-20, 20],
    maxRoll: 20,
  },
  {
    id: "tilt_up",
    label: "Slight Upward Tilt",
    shortLabel: "Tilt Up",
    instruction: "Face forward and lift your chin slightly upward.",
    voicePrompt: "Face forward and tilt your chin slightly up.",
    defaultDirection: "up",
    yawRange: [-16, 16],
    pitchRange: [8, 36],
    maxRoll: 16,
  },
  {
    id: "tilt_down",
    label: "Slight Downward Tilt",
    shortLabel: "Tilt Down",
    instruction: "Face forward and tuck your chin slightly downward.",
    voicePrompt: "Face forward and tilt your chin slightly down.",
    defaultDirection: "down",
    yawRange: [-16, 16],
    pitchRange: [-36, -8],
    maxRoll: 16,
  },
];

/**
 * Extracts yaw, pitch, and roll (in degrees) from MediaPipe's 4x4 column-major
 * facialTransformationMatrixes[0].data with verified physical left/right polarity:
 *   physical LEFT turn  => negative yaw
 *   physical RIGHT turn => positive yaw
 */
export function estimateHeadPose(
  matrixData: number[] | Float32Array | undefined,
  landmarks: NormalizedLandmark[]
): HeadPose {
  if (matrixData && matrixData.length >= 16) {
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

    // Negate yaw so physical LEFT turn is negative and physical RIGHT turn is positive
    const yaw = -Math.round(yawRad * radToDeg * 10) / 10;
    const pitch = Math.round(-pitchRad * radToDeg * 10) / 10;
    const roll = Math.round(rollRad * radToDeg * 10) / 10;

    return { yaw, pitch, roll };
  }

  // Fallback geometric head pose from canonical MediaPipe landmarks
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
  const eyeDist = Math.max(
    0.01,
    Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y)
  );

  // In raw camera coordinates, turning physical LEFT moves nose toward +X; negate so LEFT < 0
  const yaw = -Math.round(((nose.x - eyeMidX) / eyeDist) * 85 * 10) / 10;

  const faceHeight = Math.max(0.01, chin.y - forehead.y);
  const expectedNoseY = eyeMidY + faceHeight * 0.24;
  const pitch = Math.round(((expectedNoseY - nose.y) / faceHeight) * 95 * 10) / 10;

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
 * returning both a coaching hint and an exact arrow direction.
 */
export function evaluatePoseAlignment(
  pose: HeadPose,
  target: AngleTargetSpec
): { aligned: boolean; hint: string; direction: GuidanceDirection } {
  const [minYaw, maxYaw] = target.yawRange;
  const [minPitch, maxPitch] = target.pitchRange;

  if (pose.yaw < minYaw) {
    return {
      aligned: false,
      hint: target.id.startsWith("left")
        ? "Turn slightly back to your right"
        : "Turn your head to your right",
      direction: "right",
    };
  }
  if (pose.yaw > maxYaw) {
    return {
      aligned: false,
      hint: target.id.startsWith("right")
        ? "Turn slightly back to your left"
        : "Turn your head to your left",
      direction: "left",
    };
  }

  if (pose.pitch < minPitch) {
    return {
      aligned: false,
      hint: "Tilt your chin slightly up",
      direction: "up",
    };
  }
  if (pose.pitch > maxPitch) {
    return {
      aligned: false,
      hint: "Tilt your chin slightly down",
      direction: "down",
    };
  }

  if (Math.abs(pose.roll) > target.maxRoll) {
    return {
      aligned: false,
      hint: "Keep your head level",
      direction: "aligned",
    };
  }

  return {
    aligned: true,
    hint: "Perfect — hold steady",
    direction: "aligned",
  };
}
