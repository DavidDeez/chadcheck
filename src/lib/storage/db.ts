import { openDB, DBSchema, IDBPDatabase } from "idb";
import {
  FacialScanResult,
  ManualMeasurementEntry,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";

interface ChadCheckDBSchema extends DBSchema {
  profiles: {
    key: string;
    value: UserProfile;
  };
  facialScans: {
    key: string;
    value: FacialScanResult;
    indexes: { "by-date": string };
  };
  physiqueScans: {
    key: string;
    value: PhysiqueScanResult;
    indexes: { "by-date": string };
  };
  manualMeasurements: {
    key: string;
    value: ManualMeasurementEntry;
    indexes: { "by-date": string };
  };
}

const DB_NAME = "chadcheck_local_db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ChadCheckDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<ChadCheckDBSchema>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB is only available in the browser."));
  }
  if (!dbPromise) {
    dbPromise = openDB<ChadCheckDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("profiles")) {
          db.createObjectStore("profiles", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("facialScans")) {
          const store = db.createObjectStore("facialScans", { keyPath: "id" });
          store.createIndex("by-date", "createdAt");
        }
        if (!db.objectStoreNames.contains("physiqueScans")) {
          const store = db.createObjectStore("physiqueScans", { keyPath: "id" });
          store.createIndex("by-date", "createdAt");
        }
        if (!db.objectStoreNames.contains("manualMeasurements")) {
          const store = db.createObjectStore("manualMeasurements", {
            keyPath: "id",
          });
          store.createIndex("by-date", "recordedAt");
        }
      },
    });
  }
  return dbPromise;
}

export async function getPrimaryProfile(profileId?: string): Promise<UserProfile | null> {
  const db = await getDb();
  if (profileId) {
    const exact = await db.get("profiles", profileId);
    if (exact) return exact;
    return null;
  }
  const all = await db.getAll("profiles");
  return all.length > 0 ? all[0] : null;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  await db.put("profiles", profile);
}

export async function getAllFacialScans(profileId?: string): Promise<FacialScanResult[]> {
  const db = await getDb();
  const scans = await db.getAllFromIndex("facialScans", "by-date");
  const filtered = profileId
    ? scans.filter((s) => s.profileId === profileId)
    : scans;
  return filtered.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function saveFacialScan(scan: FacialScanResult): Promise<void> {
  const db = await getDb();
  await db.put("facialScans", scan);
}

export async function deleteFacialScan(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("facialScans", id);
}

export async function getAllPhysiqueScans(profileId?: string): Promise<PhysiqueScanResult[]> {
  const db = await getDb();
  const scans = await db.getAllFromIndex("physiqueScans", "by-date");
  const filtered = profileId
    ? scans.filter((s) => s.profileId === profileId)
    : scans;
  return filtered.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function savePhysiqueScan(scan: PhysiqueScanResult): Promise<void> {
  const db = await getDb();
  await db.put("physiqueScans", scan);
}

export async function deletePhysiqueScan(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("physiqueScans", id);
}

export async function getAllManualMeasurements(): Promise<ManualMeasurementEntry[]> {
  const db = await getDb();
  const entries = await db.getAllFromIndex("manualMeasurements", "by-date");
  return entries.sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
  );
}

export async function saveManualMeasurement(
  entry: ManualMeasurementEntry
): Promise<void> {
  const db = await getDb();
  await db.put("manualMeasurements", entry);
}

export async function deleteManualMeasurement(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("manualMeasurements", id);
}

export interface ExportedChadCheckData {
  exportedAt: string;
  version: string;
  profile: UserProfile | null;
  facialScans: FacialScanResult[];
  physiqueScans: PhysiqueScanResult[];
  manualMeasurements: ManualMeasurementEntry[];
}

export async function exportAllData(): Promise<ExportedChadCheckData> {
  const [profile, facialScans, physiqueScans, manualMeasurements] =
    await Promise.all([
      getPrimaryProfile(),
      getAllFacialScans(),
      getAllPhysiqueScans(),
      getAllManualMeasurements(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    version: "1.0.0",
    profile,
    facialScans,
    physiqueScans,
    manualMeasurements,
  };
}

export async function importAllData(data: ExportedChadCheckData): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["profiles", "facialScans", "physiqueScans", "manualMeasurements"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("profiles").clear(),
    tx.objectStore("facialScans").clear(),
    tx.objectStore("physiqueScans").clear(),
    tx.objectStore("manualMeasurements").clear(),
  ]);

  if (data.profile) {
    await tx.objectStore("profiles").put(data.profile);
  }
  for (const scan of data.facialScans ?? []) {
    await tx.objectStore("facialScans").put(scan);
  }
  for (const scan of data.physiqueScans ?? []) {
    await tx.objectStore("physiqueScans").put(scan);
  }
  for (const m of data.manualMeasurements ?? []) {
    await tx.objectStore("manualMeasurements").put(m);
  }
  await tx.done;
}

export async function wipeAllLocalData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["profiles", "facialScans", "physiqueScans", "manualMeasurements"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("profiles").clear(),
    tx.objectStore("facialScans").clear(),
    tx.objectStore("physiqueScans").clear(),
    tx.objectStore("manualMeasurements").clear(),
  ]);
  await tx.done;
}
