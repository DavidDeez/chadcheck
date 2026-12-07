"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  Database,
  Download,
  LogOut,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DEFAULT_RUBRIC } from "@/lib/storage/preferences";
import { OllamaConnectionStatus, testOllamaConnection } from "@/lib/ai/ollama";
import { ExportedChadCheckData } from "@/lib/storage/db";

export default function SettingsPage() {
  const router = useRouter();
  const {
    session,
    isAdmin,
    supabaseActive,
    settings,
    updateSettings,
    exportBackup,
    importBackup,
    deleteAllData,
    logOut,
  } = useApp();

  const [testingOllama, setTestingOllama] = useState(false);
  const [ollamaStatus, setOllamaStatus] =
    useState<OllamaConnectionStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleTestOllama = async () => {
    setTestingOllama(true);
    setOllamaStatus(null);
    const res = await testOllamaConnection(settings.ollama.endpoint);
    setOllamaStatus(res);
    if (
      res.reachable &&
      res.models.length > 0 &&
      !res.models.includes(settings.ollama.model)
    ) {
      updateSettings({
        ...settings,
        ollama: { ...settings.ollama, model: res.models[0] },
      });
    }
    setTestingOllama(false);
  };

  const handleExportJson = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chadcheck-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Backup exported.");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ExportedChadCheckData;
      if (!parsed || typeof parsed !== "object" || !("version" in parsed)) {
        throw new Error("Invalid backup file.");
      }
      await importBackup(parsed);
      setNotice("Backup restored.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Import failed.");
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteAll = async () => {
    if (confirm("Permanently delete your profile and all scan history?")) {
      await deleteAllData();
      router.replace("/login");
    }
  };

  const handleSignOut = async () => {
    await logOut();
    router.replace("/login");
  };

  const weightEntries: {
    key: keyof typeof settings.rubric.weights;
    label: string;
  }[] = [
    { key: "facialAesthetics", label: "Facial Aesthetics" },
    { key: "facialHarmony", label: "Facial Harmony" },
    { key: "facialSymmetry", label: "Facial Symmetry" },
    { key: "groomingPresentation", label: "Presentation" },
    { key: "physiquePresentation", label: "Physique" },
    { key: "vTaper", label: "V-Taper" },
    { key: "posture", label: "Posture" },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
          Settings
        </h1>
        {isAdmin && (
          <span className="px-3 py-1 rounded-pill bg-paper-3 border border-rule text-[var(--heat-5)] text-xs font-semibold">
            Admin Mode
          </span>
        )}
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Commercial Account & Privacy Controls (Visible to all users) */}
      <section className="fit-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#E6F4EA] text-[#34A853] flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Account & Data
              </h2>
              <p className="text-xs text-[#70757A]">
                {session?.email || "Signed in"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F1F3F4] hover:bg-[#E8EAED] text-xs font-semibold text-[#202124] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-xs font-semibold text-[#202124] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#4285F4]" />
            Export Data
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-xs font-semibold text-[#202124] cursor-pointer">
            <Upload className="w-4 h-4 text-[#34A853]" />
            Import Backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportJson}
            />
          </label>

          <button
            type="button"
            onClick={handleDeleteAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FCE8E6] hover:bg-[#FAD2CF] text-xs font-semibold text-[#C5221F] cursor-pointer sm:ml-auto"
          >
            <Trash2 className="w-4 h-4" />
            Delete All Data
          </button>
        </div>
      </section>

      {/* OWNER / ADMIN-ONLY CONTROLS (davidolukayode2@gmail.com) */}
      {isAdmin && (
        <>
          {/* Supabase Cloud Database Status */}
          <section className="fit-card p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E6F4EA] text-[#137333] flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#202124]">
                    Supabase Database
                  </h2>
                  <p className="text-xs text-[#70757A]">
                    {supabaseActive
                      ? "Connected — accounts & scans sync to Supabase PostgreSQL"
                      : "Env vars not set — running on local browser storage fallback"}
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  supabaseActive
                    ? "bg-[#E6F4EA] text-[#137333]"
                    : "bg-[#FEF7E0] text-[#B06000]"
                }`}
              >
                {supabaseActive ? "Connected" : "Fallback"}
              </span>
            </div>
          </section>

          {/* Configurable Scoring Rubric */}
          <section className="fit-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#F3E8FD] text-[#8E24AA] flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#202124]">
                    Admin Scoring Rubric
                  </h2>
                  <p className="text-xs text-[#70757A]">
                    Weights and 10-segment tier thresholds
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ ...settings, rubric: DEFAULT_RUBRIC })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1F3F4] text-xs font-semibold text-[#5F6368] hover:text-[#202124] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {weightEntries.map((item) => {
                const val = settings.rubric.weights[item.key];
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#3C4043]">
                        {item.label}
                      </span>
                      <span className="font-bold text-[#8E24AA]">{val}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={val}
                      onChange={(e) =>
                        updateSettings({
                          ...settings,
                          rubric: {
                            ...settings.rubric,
                            weights: {
                              ...settings.rubric.weights,
                              [item.key]: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full accent-[#8E24AA] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#F1F3F4]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6368] mb-3">
                10-Segment Tier Thresholds
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  { key: "trueAdam" as const, label: "10. True Adam" },
                  { key: "gigachad" as const, label: "9. Gigachad" },
                  { key: "chad" as const, label: "8. Chad" },
                  { key: "chadlite" as const, label: "7. Chadlite" },
                  { key: "htn" as const, label: "6. HTN" },
                  { key: "mtn" as const, label: "5. MTN" },
                  { key: "ltn" as const, label: "4. LTN" },
                  { key: "sub5" as const, label: "3. Sub-5" },
                  { key: "sub4" as const, label: "2. Sub-4" },
                ].map((t) => (
                  <div key={t.key}>
                    <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                      {t.label}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      max={99.5}
                      value={settings.rubric.thresholds[t.key]}
                      onChange={(e) =>
                        updateSettings({
                          ...settings,
                          rubric: {
                            ...settings.rubric,
                            thresholds: {
                              ...settings.rubric.thresholds,
                              [t.key]: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full rounded-xl border border-[#DADCE0] px-3 py-2 text-sm font-semibold tabular-nums focus:outline-none focus:border-[#8E24AA]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Admin Local Ollama AI */}
          <section className="fit-card p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E8F0FE] text-[#4285F4] flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#202124]">
                    Admin Ollama LLM
                  </h2>
                  <p className="text-xs text-[#70757A]">
                    Optional local LLM endpoint for reports
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.ollama.enabled}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      ollama: { ...settings.ollama, enabled: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#4285F4]"
                />
                <span className="text-xs font-semibold text-[#202124]">
                  Enable
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Endpoint
                </label>
                <input
                  type="text"
                  value={settings.ollama.endpoint}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      ollama: { ...settings.ollama, endpoint: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C4043] mb-1">
                  Model
                </label>
                <input
                  type="text"
                  value={settings.ollama.model}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      ollama: { ...settings.ollama, model: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={testingOllama}
                onClick={handleTestOllama}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E8F0FE] text-[#1A73E8] text-xs font-semibold cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                {testingOllama ? "Testing..." : "Test Connection"}
              </button>
              {ollamaStatus && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    ollamaStatus.reachable ? "text-[#137333]" : "text-[#C5221F]"
                  }`}
                >
                  {ollamaStatus.reachable ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Connected ({ollamaStatus.models.length} models)
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-4 h-4" />
                      {ollamaStatus.error}
                    </>
                  )}
                </span>
              )}
            </div>
          </section>

          {/* Admin Model Licences */}
          <section className="fit-card p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#202124]">
              Model Dependencies & Licences
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E8EAED] text-[#70757A]">
                    <th className="py-2 pr-3 font-semibold">Component</th>
                    <th className="py-2 pl-3 font-semibold">Licence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F4] text-[#3C4043]">
                  <tr>
                    <td className="py-2 pr-3 font-semibold">
                      MediaPipe Face & Pose Landmarker
                    </td>
                    <td className="py-2 pl-3">Apache-2.0 (Google)</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-semibold">
                      Supabase JS / Recharts / Lucide / jsPDF / idb
                    </td>
                    <td className="py-2 pl-3">MIT / ISC</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
