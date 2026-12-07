import {
  FacialScanResult,
  ManualMeasurementEntry,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";
import { getSupabaseClient } from "./client";

export async function fetchCloudProfile(
  userId: string
): Promise<UserProfile | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    displayName: data.display_name,
    gender: data.gender === "female" ? "female" : "male",
    age: Number(data.age),
    heightCm: Number(data.height_cm),
    weightKg: data.weight_kg !== null ? Number(data.weight_kg) : undefined,
    shoulderCircumferenceCm:
      data.shoulder_circumference_cm !== null
        ? Number(data.shoulder_circumference_cm)
        : undefined,
    chestCircumferenceCm:
      data.chest_circumference_cm !== null
        ? Number(data.chest_circumference_cm)
        : undefined,
    waistCircumferenceCm:
      data.waist_circumference_cm !== null
        ? Number(data.waist_circumference_cm)
        : undefined,
    hipCircumferenceCm:
      data.hip_circumference_cm !== null && data.hip_circumference_cm !== undefined
        ? Number(data.hip_circumference_cm)
        : undefined,
    bustCircumferenceCm:
      data.bust_circumference_cm !== null && data.bust_circumference_cm !== undefined
        ? Number(data.bust_circumference_cm)
        : undefined,
    underbustCircumferenceCm:
      data.underbust_circumference_cm !== null &&
      data.underbust_circumference_cm !== undefined
        ? Number(data.underbust_circumference_cm)
        : undefined,
    cupSize: typeof data.cup_size === "string" && data.cup_size ? data.cup_size : undefined,
    armCircumferenceCm:
      data.arm_circumference_cm !== null
        ? Number(data.arm_circumference_cm)
        : undefined,
    armSpanCm: data.arm_span_cm !== null ? Number(data.arm_span_cm) : undefined,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function upsertCloudProfile(profile: UserProfile): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  const basePayload = {
    id: profile.id,
    display_name: profile.displayName,
    age: profile.age,
    height_cm: profile.heightCm,
    weight_kg: profile.weightKg ?? null,
    shoulder_circumference_cm: profile.shoulderCircumferenceCm ?? null,
    chest_circumference_cm: profile.chestCircumferenceCm ?? null,
    waist_circumference_cm: profile.waistCircumferenceCm ?? null,
    arm_circumference_cm: profile.armCircumferenceCm ?? null,
    arm_span_cm: profile.armSpanCm ?? null,
    updated_at: new Date().toISOString(),
  };
  const extendedPayload = {
    ...basePayload,
    gender: profile.gender ?? "male",
    hip_circumference_cm: profile.hipCircumferenceCm ?? null,
    bust_circumference_cm: profile.bustCircumferenceCm ?? null,
    underbust_circumference_cm: profile.underbustCircumferenceCm ?? null,
    cup_size: profile.cupSize ?? null,
  };
  const { error } = await sb.from("profiles").upsert(extendedPayload);
  if (error) {
    // Graceful fallback if optional gender/female columns haven't been added to Supabase yet
    await sb.from("profiles").upsert(basePayload);
  }
}

export async function fetchCloudFacialScans(
  userId: string
): Promise<FacialScanResult[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("facial_scans")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    profileId: row.user_id,
    createdAt: row.created_at,
    delegateUsed: "GPU",
    anglesCaptured: row.angles_captured ?? [],
    angleDetails: row.angle_details ?? {},
    completenessPct: row.completeness_pct ?? 0,
    averageQuality: row.average_quality ?? 0,
    averageLighting: row.average_lighting ?? 0,
    scores: row.scores,
    metrics: row.metrics ?? [],
    visionReview: row.vision_review ?? undefined,
  }));
}

export async function insertCloudFacialScan(
  userId: string,
  scan: FacialScanResult
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  // Strip raw landmark arrays to keep cloud rows lightweight & privacy-focused
  const compactAngles: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(scan.angleDetails)) {
    if (!v) continue;
    compactAngles[k] = {
      angle: v.angle,
      capturedAt: v.capturedAt,
      framesEvaluated: v.framesEvaluated,
      bestFrameQuality: v.bestFrameQuality,
      headPose: v.headPose,
      landmarks: [],
    };
  }
  const basePayload = {
    id: scan.id,
    user_id: userId,
    created_at: scan.createdAt,
    angles_captured: scan.anglesCaptured,
    completeness_pct: scan.completenessPct,
    average_quality: scan.averageQuality,
    average_lighting: scan.averageLighting,
    scores: scan.scores,
    metrics: scan.metrics,
    angle_details: compactAngles,
  };
  const { error } = await sb.from("facial_scans").upsert({
    ...basePayload,
    vision_review: scan.visionReview ?? null,
  });
  if (error) {
    await sb.from("facial_scans").upsert(basePayload);
  }
}

export async function deleteCloudFacialScan(
  userId: string,
  scanId: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb
    .from("facial_scans")
    .delete()
    .eq("id", scanId)
    .eq("user_id", userId);
}

export async function fetchCloudPhysiqueScans(
  userId: string
): Promise<PhysiqueScanResult[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("physique_scans")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    profileId: row.user_id,
    createdAt: row.created_at,
    delegateUsed: "GPU",
    heightCmAtScan: Number(row.height_cm_at_scan),
    anglesCaptured: row.angles_captured ?? [],
    angleDetails: row.angle_details ?? {},
    completenessPct: row.completeness_pct ?? 0,
    averageQuality: row.average_quality ?? 0,
    averageLighting: row.average_lighting ?? 0,
    scores: row.scores,
    metrics: row.metrics ?? [],
    postureMetrics: row.posture_metrics ?? [],
    heightNormalizedMetrics: row.height_normalized_metrics ?? [],
    visionReview: row.vision_review ?? undefined,
  }));
}

export async function insertCloudPhysiqueScan(
  userId: string,
  scan: PhysiqueScanResult
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  const compactAngles: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(scan.angleDetails)) {
    if (!v) continue;
    compactAngles[k] = {
      angle: v.angle,
      capturedAt: v.capturedAt,
      framesEvaluated: v.framesEvaluated,
      bestFrameQuality: v.bestFrameQuality,
      landmarks: [],
    };
  }
  const basePayload = {
    id: scan.id,
    user_id: userId,
    created_at: scan.createdAt,
    height_cm_at_scan: scan.heightCmAtScan,
    angles_captured: scan.anglesCaptured,
    completeness_pct: scan.completenessPct,
    average_quality: scan.averageQuality,
    average_lighting: scan.averageLighting,
    scores: scan.scores,
    metrics: scan.metrics,
    posture_metrics: scan.postureMetrics,
    height_normalized_metrics: scan.heightNormalizedMetrics,
    angle_details: compactAngles,
  };
  const { error } = await sb.from("physique_scans").upsert({
    ...basePayload,
    vision_review: scan.visionReview ?? null,
  });
  if (error) {
    await sb.from("physique_scans").upsert(basePayload);
  }
}

export async function deleteCloudPhysiqueScan(
  userId: string,
  scanId: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb
    .from("physique_scans")
    .delete()
    .eq("id", scanId)
    .eq("user_id", userId);
}

export async function fetchCloudMeasurements(
  userId: string
): Promise<ManualMeasurementEntry[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("manual_measurements")
    .select("*")
    .eq("user_id", userId)
    .order("recorded_at", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    recordedAt: row.recorded_at,
    heightCm: Number(row.height_cm),
    weightKg: row.weight_kg !== null ? Number(row.weight_kg) : undefined,
    shoulderCircumferenceCm:
      row.shoulder_circumference_cm !== null
        ? Number(row.shoulder_circumference_cm)
        : undefined,
    chestCircumferenceCm:
      row.chest_circumference_cm !== null
        ? Number(row.chest_circumference_cm)
        : undefined,
    waistCircumferenceCm:
      row.waist_circumference_cm !== null
        ? Number(row.waist_circumference_cm)
        : undefined,
    armCircumferenceCm:
      row.arm_circumference_cm !== null
        ? Number(row.arm_circumference_cm)
        : undefined,
    armSpanCm: row.arm_span_cm !== null ? Number(row.arm_span_cm) : undefined,
    notes: row.notes ?? undefined,
  }));
}

export async function insertCloudMeasurement(
  userId: string,
  entry: ManualMeasurementEntry
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("manual_measurements").upsert({
    id: entry.id,
    user_id: userId,
    recorded_at: entry.recordedAt,
    height_cm: entry.heightCm,
    weight_kg: entry.weightKg ?? null,
    shoulder_circumference_cm: entry.shoulderCircumferenceCm ?? null,
    chest_circumference_cm: entry.chestCircumferenceCm ?? null,
    waist_circumference_cm: entry.waistCircumferenceCm ?? null,
    arm_circumference_cm: entry.armCircumferenceCm ?? null,
    arm_span_cm: entry.armSpanCm ?? null,
    notes: entry.notes ?? null,
  });
}

export async function deleteCloudMeasurement(
  userId: string,
  id: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb
    .from("manual_measurements")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
}

export async function wipeCloudUserData(userId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await Promise.all([
    sb.from("facial_scans").delete().eq("user_id", userId),
    sb.from("physique_scans").delete().eq("user_id", userId),
    sb.from("manual_measurements").delete().eq("user_id", userId),
    sb.from("profiles").delete().eq("id", userId),
  ]);
}
