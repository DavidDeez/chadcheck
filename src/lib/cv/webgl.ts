export interface WebGLCapability {
  supported: boolean;
  version: "webgl2" | "webgl" | "none";
  recommendedDelegate: "GPU" | "CPU";
  renderer?: string;
}

let cachedCapability: WebGLCapability | null = null;

/**
 * Detects WebGL availability so MediaPipe tasks can safely fall back to CPU
 * on devices, virtual machines, or browsers without hardware WebGL support.
 */
export function detectWebGLCapability(): WebGLCapability {
  if (cachedCapability) return cachedCapability;
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, version: "none", recommendedDelegate: "CPU" };
  }

  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2");
    if (gl2) {
      const debugInfo = gl2.getExtension("WEBGL_debug_renderer_info");
      const renderer = debugInfo
        ? String(gl2.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
        : undefined;
      cachedCapability = {
        supported: true,
        version: "webgl2",
        recommendedDelegate: "GPU",
        renderer,
      };
      return cachedCapability;
    }

    const gl1 =
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl1) {
      cachedCapability = {
        supported: true,
        version: "webgl",
        recommendedDelegate: "GPU",
      };
      return cachedCapability;
    }
  } catch {
    // Fall through to CPU fallback
  }

  cachedCapability = {
    supported: false,
    version: "none",
    recommendedDelegate: "CPU",
  };
  return cachedCapability;
}
