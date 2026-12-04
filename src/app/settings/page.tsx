"use client";

import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Download,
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
  const {
    settings,
    updateSettings,
    exportBackup,
    importBackup,
    deleteAllData,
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
    if (res.reachable && res.models.length > 0 && !res.models.includes(settings.ollama.model)) {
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
    setNotice("Local data exported as JSON.");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ExportedChadCheckData;
      if (!parsed || typeof parsed !== "object" || !("version" in parsed)) {
        throw new Error("Invalid ChadCheck backup file.");
      }
      await importBackup(parsed);
      setNotice("Backup imported successfully!");
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Failed to import backup file."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteAll = async () => {
    if (
      confirm(
        "Permanently delete your local profile, all facial & physique scans, measurement logs, and settings from this browser?"
      )
    ) {
      await deleteAllData();
      setNotice("All local data has been wiped.");
    }
  };

  const weightEntries: {
    key: keyof typeof settings.rubric.weights;
    label: string;
  }[] = [
    { key: "facialAesthetics", label: "Facial Aesthetics" },
    { key: "facialHarmony", label: "Facial Harmony" },
    { key: "facialSymmetry", label: "Facial Symmetry" },
    { key: "groomingPresentation", label: "Grooming & Presentation" },
    { key: "physiquePresentation", label: "Physique Presentation" },
    { key: "vTaper", label: "V-Taper Visual Index" },
    { key: "posture", label: "Posture Alignment" },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#202124]">
          Settings
        </h1>
        <p className="text-sm text-[#5F6368] mt-0.5">
          Configure your subjective scoring rubric, optional local Ollama AI, and
          privacy controls.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. Configurable Aesthetic Scoring Rubric */}
      <section className="fit-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#F3E8FD] text-[#8E24AA] flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Configurable Aesthetic Scoring Rubric
              </h2>
              <p className="text-xs text-[#70757A]">
                Subjective & entertainment-oriented weights and tier thresholds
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
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {weightEntries.map((item) => {
            const val = settings.rubric.weights[item.key];
            return (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#3C4043]">{item.label}</span>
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
            10-Segment Aesthetic Tier Thresholds (0.00 – 100.00)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[
              { key: "trueAdam" as const, label: "10. True Adam (min)" },
              { key: "gigachad" as const, label: "9. Gigachad (min)" },
              { key: "chad" as const, label: "8. Chad (min)" },
              { key: "chadlite" as const, label: "7. Chadlite (min)" },
              { key: "htn" as const, label: "6. High-Tier Normie / HTN" },
              { key: "mtn" as const, label: "5. Mid-Tier Normie / MTN" },
              { key: "ltn" as const, label: "4. Low-Tier Normie / LTN" },
              { key: "sub5" as const, label: "3. Sub-5 (min)" },
              { key: "sub4" as const, label: "2. Sub-4 (min)" },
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
          <p className="text-[11px] text-[#70757A] mt-2">
            Segment 1 (&ldquo;Untapped Baseline&rdquo;) covers scores below the Sub-4 threshold.
            All 10 tiers are subjective entertainment categories — sensitive demographic traits are never used.
          </p>
        </div>
      </section>

      {/* 2. Optional Local AI via Ollama (Zero Paid APIs) */}
      <section className="fit-card p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#E8F0FE] text-[#4285F4] flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#202124]">
                Optional Local AI (Ollama)
              </h2>
              <p className="text-xs text-[#70757A]">
                Zero paid APIs — connect a local Ollama model for narrative explanations,
                or leave off to use deterministic offline templates.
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
            <span className="text-xs font-semibold text-[#202124]">Enable</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4043] mb-1">
              Local Ollama Endpoint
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
              placeholder="http://localhost:11434"
              className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#4285F4]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4043] mb-1">
              Installed Model Name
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
              placeholder="llama3.2"
              className="w-full rounded-xl border border-[#DADCE0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#4285F4]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={testingOllama}
            onClick={handleTestOllama}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC] text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Wifi className="w-3.5 h-3.5" />
            {testingOllama ? "Checking localhost..." : "Test Ollama Connection"}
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
                  Connected! {ollamaStatus.models.length} local model(s) detected.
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

        {ollamaStatus?.reachable && ollamaStatus.models.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {ollamaStatus.models.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  updateSettings({
                    ...settings,
                    ollama: { ...settings.ollama, model: m },
                  })
                }
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  settings.ollama.model === m
                    ? "bg-[#4285F4] border-[#4285F4] text-white"
                    : "bg-[#F8FAFC] border-[#E8EAED] text-[#3C4043]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] p-3.5 text-[11px] text-[#5F6368] leading-relaxed text-justify">
          <strong>Local Setup Tip:</strong> To allow your browser to talk to local
          Ollama, start Ollama with{" "}
          <code className="px-1.5 py-0.5 rounded bg-white border border-[#E8EAED] text-[#202124]">
            OLLAMA_ORIGINS=&quot;*&quot; ollama serve
          </code>
          . If Ollama is unreachable, ChadCheck automatically falls back to its
          built-in deterministic coaching engine.
        </div>
      </section>

      {/* 3. Privacy & Data Management */}
      <section className="fit-card p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#E6F4EA] text-[#34A853] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#202124]">
              Privacy & Local Data Controls
            </h2>
            <p className="text-xs text-[#70757A]">
              Everything is stored locally in IndexedDB & LocalStorage. Zero cloud uploads.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-start justify-between gap-4 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[#202124]">
                Store low-res local scan thumbnails
              </div>
              <div className="text-[11px] text-[#5F6368] mt-0.5">
                Off by default. When disabled, raw camera frames are discarded
                immediately after landmark math completes.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.privacy.storeScanThumbnails}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  privacy: {
                    ...settings.privacy,
                    storeScanThumbnails: e.target.checked,
                  },
                })
              }
              className="mt-1 w-4 h-4 accent-[#34A853]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[#202124]">
                Expand reference methodologies by default
              </div>
              <div className="text-[11px] text-[#5F6368] mt-0.5">
                Automatically show landmark formulas on every Facial and Physique metric card.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.privacy.showMethodologyByDefault}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  privacy: {
                    ...settings.privacy,
                    showMethodologyByDefault: e.target.checked,
                  },
                })
              }
              className="mt-1 w-4 h-4 accent-[#4285F4]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-xs font-semibold text-[#202124] cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#4285F4]" />
            Export All Data (JSON)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-xs font-semibold text-[#202124] cursor-pointer">
            <Upload className="w-4 h-4 text-[#34A853]" />
            Import Backup (JSON)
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
            Delete All Local Data
          </button>
        </div>
      </section>

      {/* 4. Model Dependencies & Licences */}
      <section className="fit-card p-6 space-y-3">
        <h2 className="text-sm font-bold text-[#202124]">
          On-Device Model Dependencies & Licences
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E8EAED] text-[#70757A]">
                <th className="py-2 pr-3 font-semibold">Component</th>
                <th className="py-2 px-3 font-semibold">Purpose</th>
                <th className="py-2 pl-3 font-semibold">Licence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F4] text-[#3C4043]">
              <tr>
                <td className="py-2 pr-3 font-semibold">MediaPipe Face Landmarker</td>
                <td className="py-2 px-3">478-point 3D facial mesh & pose transformation matrix</td>
                <td className="py-2 pl-3">Apache-2.0 (Google)</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">MediaPipe Pose Landmarker Lite</td>
                <td className="py-2 px-3">33-point body skeleton & posture alignment</td>
                <td className="py-2 pl-3">Apache-2.0 (Google)</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Recharts / Lucide / jsPDF / idb</td>
                <td className="py-2 px-3">Local charts, UI icons, PDF export, IndexedDB persistence</td>
                <td className="py-2 pl-3">MIT / ISC</td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-semibold">Ollama (Optional Local Runtime)</td>
                <td className="py-2 px-3">Optional user-hosted local LLM narrative summaries</td>
                <td className="py-2 pl-3">MIT (user-installed)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
