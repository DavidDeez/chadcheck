"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AIInsightBundle,
  AppSettings,
  FacialScanResult,
  ManualMeasurementEntry,
  OverallScoreSummary,
  PhysiqueScanResult,
  UserProfile,
} from "@/types";
import {
  deleteFacialScan,
  deleteManualMeasurement,
  deletePhysiqueScan,
  exportAllData,
  ExportedChadCheckData,
  getAllFacialScans,
  getAllManualMeasurements,
  getAllPhysiqueScans,
  getPrimaryProfile,
  importAllData,
  saveFacialScan,
  saveManualMeasurement,
  savePhysiqueScan,
  saveProfile,
  wipeAllLocalData,
} from "@/lib/storage/db";
import {
  clearPreferences,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from "@/lib/storage/preferences";
import {
  AuthSession,
  clearAllAccounts,
  clearSession,
  createGuestSession,
  getActiveSession,
  logInLocalAccount,
  signUpLocalAccount,
} from "@/lib/storage/auth";
import { computeOverallSummary } from "@/lib/scoring/engine";
import { generateDeterministicInsights } from "@/lib/ai/deterministic";
import { generateAIInsights } from "@/lib/ai/ollama";

interface AppContextValue {
  hydrated: boolean;
  session: AuthSession | null;
  profile: UserProfile | null;
  facialScans: FacialScanResult[];
  physiqueScans: PhysiqueScanResult[];
  manualMeasurements: ManualMeasurementEntry[];
  settings: AppSettings;
  latestFacialScan: FacialScanResult | null;
  latestPhysiqueScan: PhysiqueScanResult | null;
  overallSummary: OverallScoreSummary;
  facialOnlySummary: OverallScoreSummary;
  physiqueOnlySummary: OverallScoreSummary;
  insights: AIInsightBundle;
  refreshingInsights: boolean;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  signUp: (params: {
    displayName: string;
    email: string;
    password: string;
    age: number;
    heightCm: number;
    weightKg?: number;
  }) => Promise<void>;
  logIn: (params: {
    email: string;
    password: string;
    remember?: boolean;
  }) => Promise<void>;
  logOut: () => void;
  continueAsGuest: () => Promise<void>;
  updateProfile: (profile: UserProfile) => Promise<void>;
  addFacialScan: (scan: FacialScanResult) => Promise<void>;
  removeFacialScan: (id: string) => Promise<void>;
  addPhysiqueScan: (scan: PhysiqueScanResult) => Promise<void>;
  removePhysiqueScan: (id: string) => Promise<void>;
  addManualMeasurement: (entry: ManualMeasurementEntry) => Promise<void>;
  removeManualMeasurement: (id: string) => Promise<void>;
  updateSettings: (next: AppSettings) => void;
  refreshInsights: () => Promise<void>;
  exportBackup: () => Promise<ExportedChadCheckData>;
  importBackup: (data: ExportedChadCheckData) => Promise<void>;
  deleteAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [facialScans, setFacialScans] = useState<FacialScanResult[]>([]);
  const [physiqueScans, setPhysiqueScans] = useState<PhysiqueScanResult[]>([]);
  const [manualMeasurements, setManualMeasurements] = useState<
    ManualMeasurementEntry[]
  >([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [customInsights, setCustomInsights] = useState<AIInsightBundle | null>(
    null
  );
  const [refreshingInsights, setRefreshingInsights] = useState(false);

  const loadForAccount = useCallback(async (activeSess: AuthSession | null) => {
    try {
      const loadedSettings = loadSettings();
      setSettings(loadedSettings);
      setSession(activeSess);

      const acctId = activeSess?.accountId;
      const [prof, fScans, pScans, mLogs] = await Promise.all([
        getPrimaryProfile(acctId),
        getAllFacialScans(acctId),
        getAllPhysiqueScans(acctId),
        getAllManualMeasurements(),
      ]);
      setProfile(prof);
      setFacialScans(fScans);
      setPhysiqueScans(pScans);
      setManualMeasurements(mLogs);
      if (activeSess && !prof) {
        setOnboardingOpen(true);
      } else {
        setOnboardingOpen(false);
      }
    } catch (err) {
      console.error("[ChadCheck] Local DB hydration warning:", err);
    } finally {
      setHydrated(true);
    }
  }, []);

  const loadAll = useCallback(async () => {
    const active = getActiveSession();
    await loadForAccount(active);
  }, [loadForAccount]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const latestFacialScan = facialScans[0] ?? null;
  const previousFacialScan = facialScans[1] ?? null;
  const latestPhysiqueScan = physiqueScans[0] ?? null;
  const previousPhysiqueScan = physiqueScans[1] ?? null;

  const overallSummary = useMemo(
    () =>
      computeOverallSummary(
        latestFacialScan,
        latestPhysiqueScan,
        settings.rubric
      ),
    [latestFacialScan, latestPhysiqueScan, settings.rubric]
  );

  const facialOnlySummary = useMemo(
    () => computeOverallSummary(latestFacialScan, null, settings.rubric),
    [latestFacialScan, settings.rubric]
  );

  const physiqueOnlySummary = useMemo(
    () => computeOverallSummary(null, latestPhysiqueScan, settings.rubric),
    [latestPhysiqueScan, settings.rubric]
  );

  const deterministicInsights = useMemo(
    () =>
      generateDeterministicInsights({
        profile,
        facialScan: latestFacialScan,
        previousFacialScan,
        physiqueScan: latestPhysiqueScan,
        previousPhysiqueScan,
        summary: overallSummary,
      }),
    [
      profile,
      latestFacialScan,
      previousFacialScan,
      latestPhysiqueScan,
      previousPhysiqueScan,
      overallSummary,
    ]
  );

  const insights = customInsights ?? deterministicInsights;

  const refreshInsights = useCallback(async () => {
    setRefreshingInsights(true);
    try {
      const next = await generateAIInsights({
        config: settings.ollama,
        profile,
        facialScan: latestFacialScan,
        previousFacialScan,
        physiqueScan: latestPhysiqueScan,
        previousPhysiqueScan,
        summary: overallSummary,
      });
      setCustomInsights(next);
    } finally {
      setRefreshingInsights(false);
    }
  }, [
    settings.ollama,
    profile,
    latestFacialScan,
    previousFacialScan,
    latestPhysiqueScan,
    previousPhysiqueScan,
    overallSummary,
  ]);

  const signUp = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
      age: number;
      heightCm: number;
      weightKg?: number;
    }) => {
      const newSession = await signUpLocalAccount({
        displayName: params.displayName,
        email: params.email,
        password: params.password,
      });
      const now = new Date().toISOString();
      const newProfile: UserProfile = {
        id: newSession.accountId,
        displayName: params.displayName.trim(),
        age: Math.round(params.age),
        heightCm: Math.round(params.heightCm * 10) / 10,
        weightKg: params.weightKg,
        createdAt: now,
        updatedAt: now,
      };
      await saveProfile(newProfile);
      await saveManualMeasurement({
        id: `meas_${Date.now()}`,
        recordedAt: now,
        heightCm: newProfile.heightCm,
        weightKg: newProfile.weightKg,
        notes: "Initial sign-up baseline",
      });
      setCustomInsights(null);
      await loadForAccount(newSession);
    },
    [loadForAccount]
  );

  const logIn = useCallback(
    async (params: { email: string; password: string; remember?: boolean }) => {
      const loggedIn = await logInLocalAccount(params);
      setCustomInsights(null);
      await loadForAccount(loggedIn);
    },
    [loadForAccount]
  );

  const logOut = useCallback(() => {
    clearSession();
    setSession(null);
    setProfile(null);
    setFacialScans([]);
    setPhysiqueScans([]);
    setCustomInsights(null);
    setOnboardingOpen(false);
  }, []);

  const continueAsGuest = useCallback(async () => {
    const guest = createGuestSession();
    setCustomInsights(null);
    await loadForAccount(guest);
  }, [loadForAccount]);

  const updateProfile = useCallback(
    async (next: UserProfile) => {
      const scoped: UserProfile = {
        ...next,
        id: session?.accountId ?? next.id ?? "primary_local_user",
      };
      await saveProfile(scoped);
      setProfile(scoped);
      setOnboardingOpen(false);
      setCustomInsights(null);
    },
    [session?.accountId]
  );

  const addFacialScan = useCallback(async (scan: FacialScanResult) => {
    await saveFacialScan(scan);
    setFacialScans((prev) => [scan, ...prev.filter((s) => s.id !== scan.id)]);
    setCustomInsights(null);
  }, []);

  const removeFacialScan = useCallback(async (id: string) => {
    await deleteFacialScan(id);
    setFacialScans((prev) => prev.filter((s) => s.id !== id));
    setCustomInsights(null);
  }, []);

  const addPhysiqueScan = useCallback(async (scan: PhysiqueScanResult) => {
    await savePhysiqueScan(scan);
    setPhysiqueScans((prev) => [scan, ...prev.filter((s) => s.id !== scan.id)]);
    setCustomInsights(null);
  }, []);

  const removePhysiqueScan = useCallback(async (id: string) => {
    await deletePhysiqueScan(id);
    setPhysiqueScans((prev) => prev.filter((s) => s.id !== id));
    setCustomInsights(null);
  }, []);

  const addManualMeasurement = useCallback(
    async (entry: ManualMeasurementEntry) => {
      await saveManualMeasurement(entry);
      setManualMeasurements((prev) => [
        entry,
        ...prev.filter((m) => m.id !== entry.id),
      ]);
    },
    []
  );

  const removeManualMeasurement = useCallback(async (id: string) => {
    await deleteManualMeasurement(id);
    setManualMeasurements((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const updateSettings = useCallback((next: AppSettings) => {
    saveSettings(next);
    setSettings(next);
    setCustomInsights(null);
  }, []);

  const exportBackup = useCallback(async () => exportAllData(), []);

  const importBackup = useCallback(
    async (data: ExportedChadCheckData) => {
      await importAllData(data);
      await loadAll();
    },
    [loadAll]
  );

  const deleteAllData = useCallback(async () => {
    await wipeAllLocalData();
    clearPreferences();
    clearAllAccounts();
    setSession(null);
    setProfile(null);
    setFacialScans([]);
    setPhysiqueScans([]);
    setManualMeasurements([]);
    setSettings(DEFAULT_SETTINGS);
    setCustomInsights(null);
    setOnboardingOpen(false);
  }, []);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        session,
        profile,
        facialScans,
        physiqueScans,
        manualMeasurements,
        settings,
        latestFacialScan,
        latestPhysiqueScan,
        overallSummary,
        facialOnlySummary,
        physiqueOnlySummary,
        insights,
        refreshingInsights,
        onboardingOpen,
        setOnboardingOpen,
        signUp,
        logIn,
        logOut,
        continueAsGuest,
        updateProfile,
        addFacialScan,
        removeFacialScan,
        addPhysiqueScan,
        removePhysiqueScan,
        addManualMeasurement,
        removeManualMeasurement,
        updateSettings,
        refreshInsights,
        exportBackup,
        importBackup,
        deleteAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
