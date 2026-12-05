"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Camera,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  LogOut,
  ScanFace,
  Search,
  Settings,
  TrendingUp,
  User,
  X,
} from "lucide-react";

interface QuickAction {
  id: string;
  label: string;
  group: "Quick Actions" | "Navigate";
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSignOut,
}: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const actions = useMemo<QuickAction[]>(
    () => [
      {
        id: "scan-facial",
        label: "Start 7-Angle Facial Scan",
        group: "Quick Actions",
        keywords: "camera face scan photo upload",
        icon: ScanFace,
        accent: "text-[#60A5FA]",
        run: () => router.push("/scan?mode=facial"),
      },
      {
        id: "scan-physique",
        label: "Start 3-Angle Physique Scan",
        group: "Quick Actions",
        keywords: "body posture v-taper camera photo upload",
        icon: Activity,
        accent: "text-[#34D399]",
        run: () => router.push("/scan?mode=physique"),
      },
      {
        id: "full-rating",
        label: "Open Full Rating & Potential Simulator",
        group: "Quick Actions",
        keywords: "combined overall score potential tier",
        icon: Layers,
        accent: "text-[#C084FC]",
        run: () => router.push("/full"),
      },
      {
        id: "export-report",
        label: "View Report & Download Share Card",
        group: "Quick Actions",
        keywords: "pdf png export share card",
        icon: FileBarChart2,
        accent: "text-[#C084FC]",
        run: () => router.push("/report"),
      },
      {
        id: "nav-dashboard",
        label: "Dashboard",
        group: "Navigate",
        keywords: "home overview",
        icon: LayoutDashboard,
        accent: "text-[#C084FC]",
        run: () => router.push("/"),
      },
      {
        id: "nav-facial",
        label: "Facial Analysis",
        group: "Navigate",
        keywords: "symmetry thirds fwhr jaw",
        icon: ScanFace,
        accent: "text-[#60A5FA]",
        run: () => router.push("/facial"),
      },
      {
        id: "nav-physique",
        label: "Physique Analysis",
        group: "Navigate",
        keywords: "shoulders posture waist taper",
        icon: Activity,
        accent: "text-[#34D399]",
        run: () => router.push("/physique"),
      },
      {
        id: "nav-scan",
        label: "Scan Centre",
        group: "Navigate",
        keywords: "camera upload views",
        icon: Camera,
        accent: "text-[#60A5FA]",
        run: () => router.push("/scan"),
      },
      {
        id: "nav-progress",
        label: "Progress Tracking",
        group: "Navigate",
        keywords: "history chart compare",
        icon: TrendingUp,
        accent: "text-[#FB923C]",
        run: () => router.push("/progress"),
      },
      {
        id: "nav-profile",
        label: "My Profile & Measurements",
        group: "Navigate",
        keywords: "height weight waist shoulders tape",
        icon: User,
        accent: "text-[#34D399]",
        run: () => router.push("/profile"),
      },
      {
        id: "nav-settings",
        label: "Settings",
        group: "Navigate",
        keywords: "account backup export admin rubric",
        icon: Settings,
        accent: "text-[#94A3B8]",
        run: () => router.push("/settings"),
      },
      {
        id: "sign-out",
        label: "Log Out",
        group: "Quick Actions",
        keywords: "sign out exit switch account",
        icon: LogOut,
        accent: "text-[#F87171]",
        run: onSignOut,
      },
    ],
    [router, onSignOut]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) =>
          filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-modal w-full max-w-lg rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-[#94A3B8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or run a quick action..."
            className="w-full !bg-transparent !border-0 text-sm text-white placeholder-[#64748B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close quick actions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No matching actions.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-white/10 text-white"
                      : "text-[#CBD5E1] hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                      <Icon className={`w-4 h-4 ${item.accent}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-[#64748B] uppercase tracking-wider font-semibold">
                        {item.group}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                      selected ? "opacity-100 text-white" : "opacity-0"
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard Footer */}
        <div className="px-4 py-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-[#64748B]">
          <span>↑↓ navigate · ↵ select</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
