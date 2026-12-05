"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Camera,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanFace,
  Search,
  Settings,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { OnboardingModal } from "./OnboardingModal";
import { JawlineLogo } from "@/components/ui/JawlineLogo";
import { CommandPalette } from "@/components/ui/CommandPalette";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accentText: string;
  accentBg: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/",
        label: "Dashboard",
        shortLabel: "Home",
        icon: LayoutDashboard,
        accentText: "text-[#8E24AA]",
        accentBg: "bg-[#F3E8FD]",
      },
      {
        href: "/scan",
        label: "Scan Centre",
        shortLabel: "Scan",
        icon: Camera,
        accentText: "text-[#1A73E8]",
        accentBg: "bg-[#E8F0FE]",
      },
    ],
  },
  {
    label: "Analysis",
    items: [
      {
        href: "/full",
        label: "Full Rating",
        shortLabel: "Full",
        icon: Layers,
        accentText: "text-[#8E24AA]",
        accentBg: "bg-[#F3E8FD]",
      },
      {
        href: "/facial",
        label: "Facial Analysis",
        shortLabel: "Facial",
        icon: ScanFace,
        accentText: "text-[#1A73E8]",
        accentBg: "bg-[#E8F0FE]",
      },
      {
        href: "/physique",
        label: "Physique Analysis",
        shortLabel: "Physique",
        icon: Activity,
        accentText: "text-[#1E8E3E]",
        accentBg: "bg-[#E6F4EA]",
      },
    ],
  },
  {
    label: "Tracking",
    items: [
      {
        href: "/progress",
        label: "Progress",
        shortLabel: "Progress",
        icon: TrendingUp,
        accentText: "text-[#D95D0B]",
        accentBg: "bg-[#FEF3E6]",
      },
      {
        href: "/report",
        label: "Full Report",
        shortLabel: "Report",
        icon: FileBarChart2,
        accentText: "text-[#8E24AA]",
        accentBg: "bg-[#F3E8FD]",
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        href: "/profile",
        label: "My Profile",
        shortLabel: "Profile",
        icon: User,
        accentText: "text-[#1E8E3E]",
        accentBg: "bg-[#E6F4EA]",
      },
      {
        href: "/settings",
        label: "Settings",
        shortLabel: "Settings",
        icon: Settings,
        accentText: "text-[#5F6368]",
        accentBg: "bg-[#F1F3F4]",
      },
    ],
  },
];

const MOBILE_BOTTOM_NAV: NavItem[] = [
  NAV_GROUPS[0].items[0], // Dashboard
  NAV_GROUPS[1].items[1], // Facial
  NAV_GROUPS[0].items[1], // Scan Centre
  NAV_GROUPS[1].items[2], // Physique
  NAV_GROUPS[1].items[0], // Full Rating
];

function isActiveRoute(pathname: string, href: string): boolean {
  const clean = pathname.replace(/\/$/, "") || "/";
  const target = href.replace(/\/$/, "") || "/";
  return clean === target;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { hydrated, session, isAdmin, profile, logOut } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const cleanPath = pathname.replace(/\/$/, "") || "/";
  const isAuthPage = cleanPath === "/login" || cleanPath === "/signup";

  // Global Cmd+K / Ctrl+K shortcut for Quick Actions modal
  useEffect(() => {
    if (isAuthPage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthPage]);

  // Enforce auth-first flow while preserving exact route on reload
  useEffect(() => {
    if (!hydrated) return;
    if (!session && !isAuthPage) {
      if (typeof window !== "undefined") {
        const currentTarget = `${window.location.pathname}${window.location.search}`;
        if (
          currentTarget &&
          currentTarget !== "/login" &&
          currentTarget !== "/signup"
        ) {
          window.sessionStorage.setItem(
            "chadcheck_redirect_after_auth",
            currentTarget
          );
        }
      }
      router.replace("/login");
    }
  }, [hydrated, session, isAuthPage, router]);

  const handleSignOut = useCallback(async () => {
    await logOut();
    setMobileMenuOpen(false);
    setCmdOpen(false);
    router.replace("/login");
  }, [logOut, router]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (!hydrated || !session) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex flex-col items-center justify-center gap-4 p-6">
        <JawlineLogo size={54} className="shadow-md rounded-[18px]" />
        <div className="w-7 h-7 rounded-full border-3 border-white/10 border-t-[#60A5FA] animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0B0F17] text-[#F3F6FC] flex flex-col lg:flex-row">
      {/* Subtle Ambient Aurora Backdrop (seeps gently through frosted glass panels) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-[#3B82F6]/14 blur-[120px]" />
        <div className="absolute top-[28%] right-[-10%] w-[520px] h-[520px] rounded-full bg-[#9333EA]/14 blur-[140px]" />
        <div className="absolute bottom-[-18%] left-[26%] w-[440px] h-[440px] rounded-full bg-[#10B981]/10 blur-[130px]" />
      </div>

      {/* Desktop Left Frosted Glass Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:fixed lg:inset-y-0 glass-panel border-r z-30">
        {/* Brand */}
        <div className="px-6 py-5 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-3 group">
            <JawlineLogo
              size={38}
              className="shrink-0 shadow-sm rounded-[13px]"
            />
            <div>
              <div className="font-display text-[19px] font-bold tracking-tight text-[#F3F6FC] leading-none">
                ChadCheck
              </div>
              <div className="text-[11px] font-medium text-[#7C8CA3] mt-1">
                Aesthetic Analytics
              </div>
            </div>
          </Link>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
                {group.label}
              </div>
              {group.items.map((item) => {
                const active = isActiveRoute(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                      active
                        ? `${item.accentBg} ${item.accentText} font-semibold border border-white/10`
                        : "text-[#94A3B8] hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? item.accentText : "text-[#64748B]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Account Card */}
        <div className="p-4 border-t border-white/[0.07]">
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-2.5">
            <Link href="/profile" className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-full bg-[#4285F4]/20 text-[#7AB3FF] flex items-center justify-center font-bold text-sm shrink-0">
                {(profile?.displayName || session.displayName || "U")
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#F3F6FC] truncate group-hover:text-[#7AB3FF]">
                    {profile?.displayName ?? session.displayName}
                  </span>
                  {isAdmin && (
                    <span className="px-1.5 py-0.5 rounded bg-[#C084FC]/20 text-[#D8B4FE] text-[9px] font-bold uppercase shrink-0">
                      Admin
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#7C8CA3] truncate">
                  {session.isGuest ? "Guest session" : session.email}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-white/[0.06] border border-white/10 hover:bg-[#F87171]/20 hover:text-[#FCA5A5] hover:border-[#F87171]/30 text-xs font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Frosted Top Header */}
      <header className="lg:hidden sticky top-0 z-30 glass-nav-mobile border-b px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <JawlineLogo
            size={34}
            className="shrink-0 shadow-2xs rounded-[11px]"
          />
          <span className="font-display font-bold text-base text-[#F3F6FC] tracking-tight">
            ChadCheck
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="p-2 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Quick Search"
          >
            <Search className="w-5 h-5" />
          </button>
          <Link
            href="/profile"
            className="p-2 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/10"
            aria-label="My Profile"
          >
            <User className="w-5 h-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-full text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Open navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Frosted Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 top-14 z-40 bg-black/55 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="glass-modal border-x-0 border-t-0 p-4 space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const active = isActiveRoute(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium ${
                        active
                          ? `${item.accentBg} ${item.accentText} font-semibold`
                          : "text-[#CBD5E1] hover:bg-white/[0.06]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#F87171]/15 text-[#FCA5A5] text-sm font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 lg:pl-[260px] pb-24 lg:pb-10 min-w-0">
        {/* Desktop Frosted Top Utility Bar with Compact ⌘K Search Widget & Log Out */}
        <div className="hidden lg:flex items-center justify-between gap-4 sticky top-0 z-20 glass-panel border-b px-8 h-14">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="inline-flex items-center justify-between gap-6 w-64 px-3.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs text-[#94A3B8] hover:text-white transition-all cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Quick actions...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[10px] font-semibold text-[#CBD5E1] font-mono">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/10 hover:border-white/20 text-xs font-semibold text-[#F3F6FC] transition-colors"
            >
              <span className="w-6 h-6 rounded-full bg-[#4285F4]/25 text-[#7AB3FF] flex items-center justify-center text-[11px] font-bold">
                {(profile?.displayName || session.displayName || "U")
                  .charAt(0)
                  .toUpperCase()}
              </span>
              <span>{profile?.displayName ?? session.displayName}</span>
              {isAdmin && (
                <span className="px-1.5 py-0.5 rounded bg-[#C084FC]/20 text-[#D8B4FE] text-[9px] font-bold uppercase">
                  Admin
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.05] border border-white/10 hover:bg-[#F87171]/20 hover:text-[#FCA5A5] hover:border-[#F87171]/30 text-xs font-semibold text-[#CBD5E1] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>

        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Frosted Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-nav-mobile border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
        {MOBILE_BOTTOM_NAV.map((item) => {
          const active = isActiveRoute(pathname, item.href);
          const Icon = item.icon;
          const isScan = item.href === "/scan";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[56px] py-1 rounded-2xl transition-colors ${
                isScan
                  ? "px-4 py-2 bg-gradient-to-r from-[#4285F4] to-[#6366F1] text-white shadow-lg shadow-[#4285F4]/35 -mt-4 rounded-full border border-white/20"
                  : active
                    ? item.accentText
                    : "text-[#94A3B8]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold mt-1 leading-none">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onSignOut={handleSignOut}
      />
      <OnboardingModal />
    </div>
  );
}
