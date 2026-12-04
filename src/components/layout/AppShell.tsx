"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Camera,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ScanFace,
  Settings,
  TrendingUp,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { OnboardingModal } from "./OnboardingModal";
import { JawlineLogo } from "@/components/ui/JawlineLogo";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accentText: string;
  accentBg: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    shortLabel: "Home",
    icon: LayoutDashboard,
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
  {
    href: "/full",
    label: "Full Rating",
    shortLabel: "Full",
    icon: Layers,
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
  {
    href: "/progress",
    label: "Progress Tracking",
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
];

const MOBILE_BOTTOM_NAV = [
  NAV_ITEMS[0], // Dashboard
  NAV_ITEMS[1], // Facial
  NAV_ITEMS[4], // Scan Centre
  NAV_ITEMS[2], // Physique
  NAV_ITEMS[3], // Full Rating
];

function isActiveRoute(pathname: string, href: string): boolean {
  const clean = pathname.replace(/\/$/, "") || "/";
  const target = href.replace(/\/$/, "") || "/";
  return clean === target;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { hydrated, session, isAdmin, profile, overallSummary, logOut } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cleanPath = pathname.replace(/\/$/, "") || "/";
  const isAuthPage = cleanPath === "/login" || cleanPath === "/signup";

  // Enforce auth-first flow: redirect unauthenticated visitors to /login
  // while preserving their target URL so reloading any page while signed in keeps them there.
  useEffect(() => {
    if (!hydrated) return;
    if (!session && !isAuthPage) {
      if (typeof window !== "undefined") {
        const currentTarget = `${window.location.pathname}${window.location.search}`;
        if (currentTarget && currentTarget !== "/login" && currentTarget !== "/signup") {
          window.sessionStorage.setItem("chadcheck_redirect_after_auth", currentTarget);
        }
      }
      router.replace("/login");
    }
  }, [hydrated, session, isAuthPage, router]);

  // Standalone full-screen layout for Login and Sign Up pages
  if (isAuthPage) {
    return <>{children}</>;
  }

  // Wait for local session hydration before rendering protected pages (prevents flicker & preserves current route on reload)
  if (!hydrated || !session) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4 p-6">
        <JawlineLogo size={54} className="shadow-md rounded-[18px]" />
        <div className="w-7 h-7 rounded-full border-3 border-[#E8F0FE] border-t-[#4285F4] animate-spin" />
      </div>
    );
  }

  const handleSignOut = async () => {
    await logOut();
    setMobileMenuOpen(false);
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#202124] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] lg:fixed lg:inset-y-0 bg-white border-r border-[#E8EAED] z-30">
        {/* Brand */}
        <div className="px-6 py-5 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-3 group">
            <JawlineLogo size={40} className="shrink-0 shadow-sm rounded-[14px]" />
            <div>
              <div className="text-[19px] font-bold tracking-tight text-[#202124] leading-none">
                ChadCheck
              </div>
              <div className="text-[11px] font-medium text-[#70757A] mt-1">
                Aesthetic & Physique CV
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all ${
                  active
                    ? `${item.accentBg} ${item.accentText} font-semibold`
                    : "text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124]"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? item.accentText : "text-[#70757A]"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Privacy & Account Card */}
        <div className="p-4 border-t border-[#F1F3F4] space-y-2.5">
          {session && !session.isGuest ? (
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] space-y-2.5">
              <Link href="/profile" className="flex items-center gap-3 group">
                <div className="w-9 h-9 rounded-full bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center font-bold text-sm shrink-0">
                  {(profile?.displayName || session.displayName)
                    .charAt(0)
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#202124] truncate group-hover:text-[#1A73E8]">
                      {profile?.displayName ?? session.displayName}
                    </span>
                    {isAdmin && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F3E8FD] text-[#8E24AA] text-[9px] font-bold uppercase shrink-0">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#70757A] truncate">
                    {session.email}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full bg-white border border-[#DADCE0] hover:bg-[#FCE8E6] hover:text-[#C5221F] hover:border-[#FAD2CF] text-[11px] font-semibold text-[#5F6368] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                href="/profile"
                className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E8EAED] hover:border-[#D2D6DC] transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center font-bold text-xs shrink-0">
                  {profile?.displayName
                    ? profile.displayName.charAt(0).toUpperCase()
                    : "G"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#202124] truncate">
                    {profile?.displayName ?? "Local Guest"}
                  </div>
                  <div className="text-[11px] text-[#70757A] truncate">
                    {profile?.heightCm ? `${profile.heightCm} cm` : "Guest mode"}
                    {overallSummary.overallScore > 0
                      ? ` · ${overallSummary.overallScore.toFixed(2)}/100`
                      : ""}
                  </div>
                </div>
              </Link>
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-full bg-white border border-[#DADCE0] hover:bg-[#F8FAFC] text-[11px] font-semibold text-[#3C4043]"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-[11px] font-semibold text-white"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Sign Up
                </Link>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8EAED] px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <JawlineLogo size={34} className="shrink-0 shadow-2xs rounded-[11px]" />
          <span className="font-bold text-base text-[#202124] tracking-tight">
            ChadCheck
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <Link
            href="/report"
            className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4]"
            aria-label="Full Report"
          >
            <FileBarChart2 className="w-5 h-5" />
          </Link>
          <Link
            href="/profile"
            className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4]"
            aria-label="My Profile"
          >
            <User className="w-5 h-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            aria-label="Open navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Down Drawer for Full Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-40 bg-[#202124]/30 backdrop-blur-xs">
          <div className="bg-white border-b border-[#E8EAED] p-4 shadow-xl space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium ${
                    active
                      ? `${item.accentBg} ${item.accentText} font-semibold`
                      : "text-[#3C4043] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-[#F1F3F4] space-y-2">
              {session && !session.isGuest ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FCE8E6] text-[#C5221F] text-sm font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out ({session.email})
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl border border-[#DADCE0] text-sm font-semibold text-[#202124]"
                  >
                    <LogIn className="w-4 h-4" />
                    Log In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-[#4285F4] text-sm font-semibold text-white"
                  >
                    <UserPlus className="w-4 h-4" />
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-[264px] pb-24 lg:pb-10 min-w-0">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EAED] px-2 py-1.5 flex items-center justify-around">
        {MOBILE_BOTTOM_NAV.map((item) => {
          const active = isActiveRoute(pathname, item.href);
          const Icon = item.icon;
          const isScan = item.href === "/scan";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[58px] py-1 rounded-2xl transition-colors ${
                isScan
                  ? "px-3.5 py-1.5 bg-[#4285F4] text-white shadow-sm -mt-3 rounded-full"
                  : active
                    ? item.accentText
                    : "text-[#70757A]"
              }`}
            >
              <Icon className={`${isScan ? "w-5 h-5" : "w-5 h-5"}`} />
              <span className="text-[10px] font-semibold mt-0.5 leading-none">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>

      <OnboardingModal />
    </div>
  );
}
