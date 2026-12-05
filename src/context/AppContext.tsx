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
import {
  getSupabaseClient,
  isAdminEmail,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  deleteCloudFacialScan,
  deleteCloudMeasurement,
  deleteCloudPhysiqueScan,
  fetchCloudFacialScans,
  fetchCloudMeasurements,
  fetchCloudPhysiqueScans,
  fetchCloudProfile,
  insertCloudFacialScan,
  insertCloudMeasurement,
  insertCloudPhysiqueScan,
  upsertCloudProfile,
  wipeCloudUserData,
} from "@/lib/supabase/repository";
import { computeOverallSummary } from "@/lib/scoring/engine";
import { generateDeterministicInsights } from "@/lib/ai/deterministic";
import { generateAIInsights } from "@/lib/ai/ollama";

interface AppContextValue {
  hydrated: boolean;
  session: AuthSession | null;
  isAdmin: boolean;
  supabaseActive: boolean;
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
    gender?: "male" | "female";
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
  logOut: () => Promise<void>;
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

  const supabaseActive = isSupabaseConfigured();
  const isAdmin = isAdminEmail(session?.email);

  const loadForAccount = useCallback(
    async (activeSess: AuthSession | null) => {
      try {
        const loadedSettings = loadSettings();
        setSettings(loadedSettings);
        setSession(activeSess);

        if (!activeSess) {
          setProfile(null);
          setFacialScans([]);
          setPhysiqueScans([]);
          setManualMeasurements([]);
          setOnboardingOpen(false);
          return;
        }

        const acctId = activeSess.accountId;

        if (supabaseActive && !activeSess.isGuest) {
          // Load from Supabase PostgreSQL first, mirror to IndexedDB
          const [cProf, cFacial, cPhysique, cMeas] = await Promise.all([
            fetchCloudProfile(acctId),
            fetchCloudFacialScans(acctId),
            fetchCloudPhysiqueScans(acctId),
            fetchCloudMeasurements(acctId),
          ]);
          const localProf = cProf ?? (await getPrimaryProfile(acctId));
          setProfile(localProf);
          setFacialScans(cFacial);
          setPhysiqueScans(cPhysique);
          setManualMeasurements(cMeas);
          setOnboardingOpen(!localProf);
          return;
        }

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
        setOnboardingOpen(!prof);
      } catch (err) {
        console.error("[ChadCheck] Hydration error:", err);
      } finally {
        setHydrated(true);
      }
    },
    [supabaseActive]
  );

  const loadAll = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      try {
        const {
          data: { session: sbSession },
        } = await sb.auth.getSession();
        if (sbSession?.user) {
          const authSess: AuthSession = {
            accountId: sbSession.user.id,
            email: sbSession.user.email ?? "",
            displayName:
              (sbSession.user.user_metadata?.display_name as string) ||
              sbSession.user.email?.split("@")[0] ||
              "User",
            isGuest: false,
            signedInAt: new Date().toISOString(),
          };
          await loadForAccount(authSess);
          return;
        }
      } catch {
        // Fall back to local session check
      }
    }
    const active = getActiveSession();
    await loadForAccount(active);
  }, [loadForAccount]);

  useEffect(() => {
    loadAll();
    const sb = getSupabaseClient();
    if (!sb) return;
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, sbSession) => {
      if (sbSession?.user) {
        const authSess: AuthSession = {
          accountId: sbSession.user.id,
          email: sbSession.user.email ?? "",
          displayName:
            (sbSession.user.user_metadata?.display_name as string) ||
            sbSession.user.email?.split("@")[0] ||
            "User",
          isGuest: false,
          signedInAt: new Date().toISOString(),
        };
        loadForAccount(authSess);
      }
    });
    return () => subscription.unsubscribe();
  }, [loadAll, loadForAccount]);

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
      gender?: "male" | "female";
      email: string;
      password: string;
      age: number;
      heightCm: number;
      weightKg?: number;
    }) => {
      const sb = getSupabaseClient();
      const now = new Date().toISOString();

      if (sb) {
        const { data, error } = await sb.auth.signUp({
          email: params.email.trim().toLowerCase(),
          password: params.password,
          options: {
            data: { display_name: params.displayName.trim() },
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin : undefined,
          },
        });
        if (error) throw new Error(error.message);
        if (!data.user) {
          throw new Error(
            "Account created. Please check your email to confirm your address before logging in."
          );
        }
        if (!data.session) {
          throw new Error(
            "Verification email sent! Please confirm your email, then log in."
          );
        }

        const newProfile: UserProfile = {
          id: data.user.id,
          displayName: params.displayName.trim(),
          gender: params.gender ?? "male",
          age: Math.round(params.age),
          heightCm: Math.round(params.heightCm * 10) / 10,
          weightKg: params.weightKg,
          createdAt: now,
          updatedAt: now,
        };
        const initialMeas: ManualMeasurementEntry = {
          id: `meas_${Date.now()}`,
          recordedAt: now,
          heightCm: newProfile.heightCm,
          weightKg: newProfile.weightKg,
          notes: "Initial baseline",
        };
        await Promise.all([
          upsertCloudProfile(newProfile),
          insertCloudMeasurement(data.user.id, initialMeas),
          saveProfile(newProfile),
          saveManualMeasurement(initialMeas),
        ]);

        const newSession: AuthSession = {
          accountId: data.user.id,
          email: data.user.email ?? params.email.trim().toLowerCase(),
          displayName: newProfile.displayName,
          isGuest: false,
          signedInAt: now,
        };
        setCustomInsights(null);
        await loadForAccount(newSession);
        return;
      }

      // Local fallback when Supabase env vars are not configured
      const newSession = await signUpLocalAccount({
        displayName: params.displayName,
        email: params.email,
        password: params.password,
      });
      const newProfile: UserProfile = {
        id: newSession.accountId,
        displayName: params.displayName.trim(),
        gender: params.gender ?? "male",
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
        notes: "Initial baseline",
      });
      setCustomInsights(null);
      await loadForAccount(newSession);
    },
    [loadForAccount]
  );

  const logIn = useCallback(
    async (params: { email: string; password: string; remember?: boolean }) => {
      const sb = getSupabaseClient();
      if (sb) {
        const { data, error } = await sb.auth.signInWithPassword({
          email: params.email.trim().toLowerCase(),
          password: params.password,
        });
        if (error) throw new Error(error.message);
        if (!data.user) throw new Error("Sign in failed. Please try again.");
        const loggedIn: AuthSession = {
          accountId: data.user.id,
          email: data.user.email ?? params.email.trim().toLowerCase(),
          displayName:
            (data.user.user_metadata?.display_name as string) ||
            data.user.email?.split("@")[0] ||
            "User",
          isGuest: false,
          signedInAt: new Date().toISOString(),
        };
        setCustomInsights(null);
        await loadForAccount(loggedIn);
        return;
      }

      const loggedIn = await logInLocalAccount(params);
      setCustomInsights(null);
      await loadForAccount(loggedIn);
    },
    [loadForAccount]
  );

  const logOut = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    clearSession();
    setSession(null);
    setProfile(null);
    setFacialScans([]);
    setPhysiqueScans([]);
    setManualMeasurements([]);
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
      if (supabaseActive && session && !session.isGuest) {
        await upsertCloudProfile(scoped);
      }
      setProfile(scoped);
      setOnboardingOpen(false);
      setCustomInsights(null);
    },
    [session, supabaseActive]
  );

  const addFacialScan = useCallback(
    async (scan: FacialScanResult) => {
      const scoped: FacialScanResult = {
        ...scan,
        profileId: session?.accountId ?? scan.profileId,
      };
      await saveFacialScan(scoped);
      if (supabaseActive && session && !session.isGuest) {
        await insertCloudFacialScan(session.accountId, scoped);
      }
      setFacialScans((prev) => [
        scoped,
        ...prev.filter((s) => s.id !== scoped.id),
      ]);
      setCustomInsights(null);
    },
    [session, supabaseActive]
  );

  const removeFacialScan = useCallback(
    async (id: string) => {
      await deleteFacialScan(id);
      if (supabaseActive && session && !session.isGuest) {
        await deleteCloudFacialScan(session.accountId, id);
      }
      setFacialScans((prev) => prev.filter((s) => s.id !== id));
      setCustomInsights(null);
    },
    [session, supabaseActive]
  );

  const addPhysiqueScan = useCallback(
    async (scan: PhysiqueScanResult) => {
      const scoped: PhysiqueScanResult = {
        ...scan,
        profileId: session?.accountId ?? scan.profileId,
      };
      await savePhysiqueScan(scoped);
      if (supabaseActive && session && !session.isGuest) {
        await insertCloudPhysiqueScan(session.accountId, scoped);
      }
      setPhysiqueScans((prev) => [
        scoped,
        ...prev.filter((s) => s.id !== scoped.id),
      ]);
      setCustomInsights(null);
    },
    [session, supabaseActive]
  );

  const removePhysiqueScan = useCallback(
    async (id: string) => {
      await deletePhysiqueScan(id);
      if (supabaseActive && session && !session.isGuest) {
        await deleteCloudPhysiqueScan(session.accountId, id);
      }
      setPhysiqueScans((prev) => prev.filter((s) => s.id !== id));
      setCustomInsights(null);
    },
    [session, supabaseActive]
  );

  const addManualMeasurement = useCallback(
    async (entry: ManualMeasurementEntry) => {
      await saveManualMeasurement(entry);
      if (supabaseActive && session && !session.isGuest) {
        await insertCloudMeasurement(session.accountId, entry);
      }
      setManualMeasurements((prev) => [
        entry,
        ...prev.filter((m) => m.id !== entry.id),
      ]);
    },
    [session, supabaseActive]
  );

  const removeManualMeasurement = useCallback(
    async (id: string) => {
      await deleteManualMeasurement(id);
      if (supabaseActive && session && !session.isGuest) {
        await deleteCloudMeasurement(session.accountId, id);
      }
      setManualMeasurements((prev) => prev.filter((m) => m.id !== id));
    },
    [session, supabaseActive]
  );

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
    if (supabaseActive && session && !session.isGuest) {
      await wipeCloudUserData(session.accountId).catch(() => {});
      const sb = getSupabaseClient();
      if (sb) await sb.auth.signOut().catch(() => {});
    }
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
  }, [session, supabaseActive]);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        session,
        isAdmin,
        supabaseActive,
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
