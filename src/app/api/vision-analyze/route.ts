import { NextRequest, NextResponse } from "next/server";
import type { VisionAIReview, VisionAISubScore } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const FIREWORKS_ENDPOINT =
  "https://api.fireworks.ai/inference/v1/chat/completions";
const DEFAULT_VISION_MODEL =
  "accounts/fireworks/models/glm-5p3-flash";
const FALLBACK_VISION_MODEL =
  "accounts/fireworks/models/qwen4-max";

const MAX_IMAGE_CHARS = 650_000; // ~480 KB base64 ceiling per image
const MIN_INTERVAL_MS = 12_000; // 12s cooldown between Vision AI calls per user
const MAX_DAILY_CALLS = 10; // max 10 Vision AI calls per user per 24h window

// Sliding-window per-user rate limit store (per serverless instance)
const userCallLog = new Map<string, number[]>();

function checkRateLimit(bucketKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const recent = (userCallLog.get(bucketKey) ?? []).filter((ts) => ts > dayAgo);

  const lastTs = recent[recent.length - 1];
  if (lastTs && now - lastTs < MIN_INTERVAL_MS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((MIN_INTERVAL_MS - (now - lastTs)) / 1000),
    };
  }
  if (recent.length >= MAX_DAILY_CALLS) {
    return { allowed: false, retryAfterSec: 3600 };
  }
  recent.push(now);
  userCallLog.set(bucketKey, recent);
  // Keep map bounded under high traffic
  if (userCallLog.size > 5000) {
    const oldestKey = userCallLog.keys().next().value;
    if (oldestKey) userCallLog.delete(oldestKey);
  }
  return { allowed: true };
}

async function verifySupabaseUser(req: NextRequest): Promise<string | null> {
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const sbAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!sbUrl || !sbAnon) {
    // Local dev mode without Supabase configured: identify by client IP
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";
    return `ip:${ip}`;
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;

  try {
    const res = await fetch(`${sbUrl.replace(/\/+$/, "")}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: sbAnon,
      },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { id?: string };
    return typeof user.id === "string" && user.id ? `user:${user.id}` : null;
  } catch {
    return null;
  }
}

interface VisionRequestPayload {
  mode: "facial" | "physique";
  gender?: "male" | "female";
  images: { angle: string; dataUrl: string }[];
  geometrySummary?: Record<string, number | string>;
}

function clampScore(val: unknown, fallback = 70): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Number(Math.max(20, Math.min(99, n)).toFixed(2));
}

function sanitizeStringArray(val: unknown, max = 3): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
}

function buildSystemPrompt(
  mode: "facial" | "physique",
  gender: "male" | "female"
): string {
  const isFemale = gender === "female";

  if (mode === "facial") {
    if (isFemale) {
      return `You are an objective, constructive feminine facial aesthetics & styling visual analyst.
You are given 1 to 3 facial scan angles alongside baseline 3D landmark scores.
Evaluate visual qualities that 3D landmarks cannot measure:
1. "Skin Radiance & Clarity" (clarity, even tone, glow, under-eye freshness)
2. "Facial Contour & Definition" (cheekbone softness/contour, clean V-line jawline, low puffiness)
3. "Hair, Brows & Styling" (hair framing, eyebrow shape/harmony, overall styling polish)
4. "Eye Area & Expression" (brightness, symmetry, natural framing)
5. "Overall Feminine Harmony" (how features blend harmoniously in real life)

Scoring calibration (0.00 to 100.00):
- 50-62: average baseline with clear skincare/styling upside
- 63-74: above average, clean presentation
- 75-84: strong, striking visual harmony
- 85-92: model/standout visual aesthetics
- 93+: rare top-percentile aesthetics

Be honest, realistic, encouraging, and practical — never harsh or insulting.
Return ONLY valid JSON matching this exact schema:
{
  "visualScore": 76.5,
  "subScores": [
    { "label": "Skin Radiance & Clarity", "score": 78, "note": "Short 1-sentence observation" },
    { "label": "Facial Contour & Definition", "score": 75, "note": "Short 1-sentence observation" },
    { "label": "Hair, Brows & Styling", "score": 79, "note": "Short 1-sentence observation" },
    { "label": "Eye Area & Expression", "score": 76, "note": "Short 1-sentence observation" },
    { "label": "Overall Feminine Harmony", "score": 77, "note": "Short 1-sentence observation" }
  ],
  "summary": "2 concise sentences summarizing visual strengths and biggest aesthetic lever.",
  "strengths": ["Short strength 1", "Short strength 2"],
  "improvements": ["Actionable visual improvement 1", "Actionable visual improvement 2", "Actionable visual improvement 3"]
}`;
    }

    return `You are an objective, constructive masculine facial aesthetics & grooming visual analyst.
You are given 1 to 3 facial scan angles (such as front, three-quarter, or profile) alongside baseline 3D landmark scores.
Your job is to evaluate visual qualities that 3D landmarks cannot measure:
1. "Skin Clarity & Texture" (clarity, even tone, under-eye appearance, hydration)
2. "Facial Leanness & Jawline Definition" (cheekbone/jawline soft-tissue definition, low puffiness)
3. "Hair, Brows & Grooming" (haircut framing, eyebrow density/shape, facial hair neatness)
4. "Eye Area & Expression" (alertness, framing, symmetry in real lighting)
5. "Overall Masculine Harmony" (how features work together naturally in real life)

Scoring calibration (0.00 to 100.00):
- 50-62: average baseline with clear grooming/leanness/skin upside
- 63-74: above average, clean presentation
- 75-84: strong, well-defined visual aesthetics
- 85-92: model/standout visual harmony & definition
- 93+: rare top-percentile aesthetics

Be honest, realistic, encouraging, and practical — never harsh or insulting.
Return ONLY valid JSON matching this exact schema:
{
  "visualScore": 74.5,
  "subScores": [
    { "label": "Skin Clarity & Texture", "score": 76, "note": "Short 1-sentence observation" },
    { "label": "Facial Leanness & Jawline Definition", "score": 73, "note": "Short 1-sentence observation" },
    { "label": "Hair, Brows & Grooming", "score": 78, "note": "Short 1-sentence observation" },
    { "label": "Eye Area & Expression", "score": 74, "note": "Short 1-sentence observation" },
    { "label": "Overall Masculine Harmony", "score": 75, "note": "Short 1-sentence observation" }
  ],
  "summary": "2 concise sentences summarizing visual strengths and biggest aesthetic lever.",
  "strengths": ["Short strength 1", "Short strength 2"],
  "improvements": ["Actionable visual improvement 1", "Actionable visual improvement 2", "Actionable visual improvement 3"]
}`;
  }

  if (isFemale) {
    return `You are an objective, respectful, constructive feminine fitness & silhouette visual analyst.
You are given 1 to 3 body scan angles (front, side, or back) alongside baseline 3D pose ratios.
Evaluate visual fitness & proportion qualities that 3D skeleton landmarks cannot measure:
1. "Hourglass Silhouette & Waist-to-Hip Balance" (waist taper, balanced shoulder-to-hip harmony, feminine curve proportion)
2. "Toned Definition & Fitness" (athletic tone, lean healthy presentation, core & shoulder tone)
3. "Upper & Lower Proportion Balance" (balanced upper torso, waist, and hip harmony)
4. "Posture & Poise" (upright carriage, shoulder alignment, confident graceful stance)
5. "Overall Visual Harmony" (overall balanced, fit, aesthetic presentation)

Scoring calibration (0.00 to 100.00):
- 50-62: early baseline with clear fitness/posture upside
- 63-74: fit / active foundation
- 75-84: toned, balanced athletic hourglass presentation
- 85-92: standout toned & proportionate physique
- 93+: elite aesthetic physique

Be honest, realistic, respectful, encouraging, and practical — never harsh or inappropriate.
Return ONLY valid JSON matching this exact schema:
{
  "visualScore": 76.0,
  "subScores": [
    { "label": "Hourglass Silhouette & Waist-to-Hip Balance", "score": 77, "note": "Short 1-sentence observation" },
    { "label": "Toned Definition & Fitness", "score": 75, "note": "Short 1-sentence observation" },
    { "label": "Upper & Lower Proportion Balance", "score": 76, "note": "Short 1-sentence observation" },
    { "label": "Posture & Poise", "score": 78, "note": "Short 1-sentence observation" },
    { "label": "Overall Visual Harmony", "score": 76, "note": "Short 1-sentence observation" }
  ],
  "summary": "2 concise sentences summarizing silhouette strengths and highest-leverage fitness/posture focus.",
  "strengths": ["Short strength 1", "Short strength 2"],
  "improvements": ["Actionable training/posture focus 1", "Actionable focus 2", "Actionable focus 3"]
}`;
  }

  return `You are an objective, constructive masculine physique & athletic presentation visual analyst.
You are given 1 to 3 upper-body scan angles (front, side, or back) alongside baseline 3D pose ratios.
Evaluate visual qualities that 3D skeleton landmarks cannot measure:
1. "Muscular Definition & Leanness" (visible muscle tone, shoulder/arm separation, midsection leanness)
2. "V-Taper & Frame Aesthetics" (visual shoulder breadth relative to waist and muscular torso taper)
3. "Upper-Body Muscular Balance" (chest, deltoid, arm, and back visual proportion)
4. "Posture & Presence" (upright carriage, shoulder alignment, relaxed athletic stance)
5. "Overall Athletic Harmony" (overall muscular look and balance)

Scoring calibration (0.00 to 100.00):
- 50-62: untrained or early baseline
- 63-74: fit / active foundation
- 75-84: athletic, clearly trained muscular physique
- 85-92: standout lean & well-proportioned muscular physique
- 93+: elite aesthetic physique

Be honest, realistic, encouraging, and practical — never harsh or insulting.
Return ONLY valid JSON matching this exact schema:
{
  "visualScore": 74.5,
  "subScores": [
    { "label": "Muscular Definition & Leanness", "score": 73, "note": "Short 1-sentence observation" },
    { "label": "V-Taper & Frame Aesthetics", "score": 77, "note": "Short 1-sentence observation" },
    { "label": "Upper-Body Muscular Balance", "score": 75, "note": "Short 1-sentence observation" },
    { "label": "Posture & Presence", "score": 76, "note": "Short 1-sentence observation" },
    { "label": "Overall Athletic Harmony", "score": 75, "note": "Short 1-sentence observation" }
  ],
  "summary": "2 concise sentences summarizing physique strengths and highest-leverage visual focus.",
  "strengths": ["Short strength 1", "Short strength 2"],
  "improvements": ["Actionable training/leanness focus 1", "Actionable focus 2", "Actionable focus 3"]
}`;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.FIREWORKS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      available: false,
      reason: "FIREWORKS_API_KEY is not configured.",
    });
  }

  // 1. Verify authenticated user (prevents unauthenticated bots from draining Fireworks credits)
  const callerId = await verifySupabaseUser(req);
  if (!callerId) {
    return NextResponse.json(
      {
        available: false,
        reason: "Authentication required for Vision AI analysis.",
      },
      { status: 401 }
    );
  }

  // 2. Enforce per-user cooldown & daily quota
  const limit = checkRateLimit(callerId);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        available: false,
        reason: "Vision AI rate limit reached. Please try again shortly.",
      },
      {
        status: 429,
        headers: limit.retryAfterSec
          ? { "Retry-After": String(limit.retryAfterSec) }
          : undefined,
      }
    );
  }

  let body: VisionRequestPayload;
  try {
    body = (await req.json()) as VisionRequestPayload;
  } catch {
    return NextResponse.json(
      { available: false, reason: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const mode = body.mode === "physique" ? "physique" : "facial";
  const gender = body.gender === "female" ? "female" : "male";
  const validImages = (body.images ?? [])
    .filter(
      (img) =>
        img &&
        typeof img.dataUrl === "string" &&
        img.dataUrl.startsWith("data:image/") &&
        img.dataUrl.length <= MAX_IMAGE_CHARS
    )
    .slice(0, 3);

  if (validImages.length === 0) {
    return NextResponse.json({
      available: false,
      reason: "No valid scan images supplied.",
    });
  }

  const primaryModel =
    process.env.FIREWORKS_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;
  const modelsToTry =
    primaryModel === FALLBACK_VISION_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_VISION_MODEL];

  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: `Analyze these ${validImages.length} ${mode} scan view(s): ${validImages
        .map((i) => i.angle)
        .join(", ")}. Baseline 3D geometry scores: ${JSON.stringify(
        body.geometrySummary ?? {}
      )}. Return strictly valid JSON.`,
    },
  ];

  for (const img of validImages) {
    userContent.push({
      type: "image_url",
      image_url: { url: img.dataUrl },
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 24000);

  try {
    let fwRes: Response | null = null;
    let usedModel = primaryModel;
    let lastErr = "";

    for (const candidateModel of modelsToTry) {
      usedModel = candidateModel;
      const attempt = await fetch(FIREWORKS_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: candidateModel,
          temperature: 0.2,
          max_tokens: 700,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: buildSystemPrompt(mode, gender) },
            { role: "user", content: userContent },
          ],
        }),
        signal: controller.signal,
      });

      if (attempt.ok) {
        fwRes = attempt;
        break;
      }
      const errText = await attempt.text().catch(() => "");
      lastErr = `Fireworks API error (${attempt.status}): ${errText.slice(0, 180)}`;
    }

    if (!fwRes) {
      return NextResponse.json({
        available: false,
        reason: lastErr || "Fireworks Vision request failed.",
      });
    }

    const fwJson = (await fwRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = fwJson.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      return NextResponse.json({
        available: false,
        reason: "Empty response from Fireworks Vision model.",
      });
    }

    // Strip potential markdown code fences
    const cleaned = rawContent
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as {
      visualScore?: number;
      subScores?: Array<{ label?: string; score?: number; note?: string }>;
      summary?: string;
      strengths?: string[];
      improvements?: string[];
    };

    const subScores: VisionAISubScore[] = Array.isArray(parsed.subScores)
      ? parsed.subScores
          .filter((s) => s && typeof s.label === "string")
          .slice(0, 6)
          .map((s) => ({
            label: String(s.label).trim(),
            score: clampScore(s.score, 72),
            note: typeof s.note === "string" ? s.note.trim() : "",
          }))
      : [];

    const avgSub =
      subScores.length > 0
        ? subScores.reduce((acc, s) => acc + s.score, 0) / subScores.length
        : 72;

    const visualScore = clampScore(parsed.visualScore, avgSub);

    const review: VisionAIReview = {
      provider: "fireworks",
      model: usedModel,
      analyzedAt: new Date().toISOString(),
      visualScore,
      subScores,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim()
          ? parsed.summary.trim()
          : "Visual analysis completed and blended with 3D geometric measurements.",
      strengths: sanitizeStringArray(parsed.strengths, 3),
      improvements: sanitizeStringArray(parsed.improvements, 3),
      blendedDelta: 0,
    };

    return NextResponse.json({ available: true, review });
  } catch (err) {
    return NextResponse.json({
      available: false,
      reason:
        err instanceof Error ? err.message : "Vision AI request failed.",
    });
  } finally {
    clearTimeout(timeout);
  }
}
