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
      },
      {
        href: "/scan",
        label: "Scan Centre",
        shortLabel: "Scan",
        icon: Camera,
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
      },
      {
        href: "/facial",
        label: "Facial Analysis",
        shortLabel: "Facial",
        icon: ScanFace,
      },
      {
        href: "/physique",
        label: "Physique Analysis",
        shortLabel: "Physique",
        icon: Activity,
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
      },
      {
        href: "/report",
        label: "Full Report",
        shortLabel: "Report",
        icon: FileBarChart2,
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
      },
      {
        href: "/settings",
        label: "Settings",
        shortLabel: "Settings",
        icon: Settings,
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
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center gap-4 p-6">
        <JawlineLogo size={54} className="rounded-well" />
        <div className="w-7 h-7 rounded-pill border-2 border-rule border-t-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-paper text-ink flex flex-col lg:flex-row">
      {/* Desktop Left Smoked-Well Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[256px] lg:fixed lg:inset-y-0 bg-paper-2 border-r border-rule z-30">
        {/* Brand */}
        <div className="px-6 py-5 flex items-center gap-3 border-b border-rule">
          <Link href="/" className="flex items-center gap-3 group">
            <JawlineLogo size={36} className="shrink-0 rounded-xl" />
            <div>
              <div className="font-display text-lg text-ink leading-none">
                ChadCheck
              </div>
              <div className="text-xs text-muted mt-1">Aesthetic analytics</div>
            </div>
          </Link>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3.5 text-xs font-medium text-muted">
                {group.label}
              </div>
              {group.items.map((item) => {
                const active = isActiveRoute(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-well text-sm font-medium transition-colors ${
                      active
                        ? "bg-paper-3 text-ink border border-rule"
                        : "text-muted hover:bg-paper-3 hover:text-ink border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-ink" : "text-muted"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Account Well */}
        <div className="p-4 border-t border-rule">
          <div className="p-3 rounded-well bg-paper border border-rule space-y-2.5">
            <Link href="/profile" className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-pill bg-accent text-accent-ink flex items-center justify-center font-medium text-sm shrink-0">
                {(profile?.displayName || session.displayName || "U")
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-ink truncate group-hover:underline">
                    {profile?.displayName ?? session.displayName}
                  </span>
                  {isAdmin && (
                    <span className="px-1.5 py-0.5 rounded bg-paper-3 text-ink-2 text-[11px] font-medium shrink-0">
                      Admin
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted truncate">
                  {session.isGuest ? "Guest session" : session.email}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-pill bg-paper-2 border border-rule hover:bg-paper-3 text-xs font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-paper border-b border-rule px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <JawlineLogo size={32} className="shrink-0 rounded-lg" />
          <span className="font-display text-lg text-ink">ChadCheck</span>
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="p-2 rounded-pill text-muted hover:text-ink hover:bg-paper-2 transition-colors cursor-pointer"
            aria-label="Quick Search"
          >
            <Search className="w-5 h-5" />
          </button>
          <Link
            href="/profile"
            className="p-2 rounded-pill text-muted hover:text-ink hover:bg-paper-2 transition-colors"
            aria-label="My Profile"
          >
            <User className="w-5 h-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-pill text-muted hover:text-ink hover:bg-paper-2 transition-colors cursor-pointer"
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

      {/* Mobile Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 top-14 z-40 bg-paper/85"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="bg-paper-2 border-b border-rule p-4 space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <div className="px-3 text-xs font-medium text-muted">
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
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-well text-sm font-medium transition-colors ${
                        active
                          ? "bg-paper-3 text-ink border border-rule"
                          : "text-ink-2 hover:bg-paper-3"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
            <div className="pt-2 border-t border-rule">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-pill bg-paper-3 border border-rule text-error text-sm font-medium cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 lg:pl-[256px] pb-24 lg:pb-10 min-w-0">
        {/* Desktop Top Utility Bar with Compact ⌘K Search Widget & Log Out */}
        <div className="hidden lg:flex items-center justify-between gap-4 sticky top-0 z-20 bg-paper border-b border-rule px-8 h-14">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="inline-flex items-center justify-between gap-6 w-64 px-3.5 py-1.5 rounded-pill bg-paper-2 hover:bg-paper-3 border border-rule text-xs text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-muted" />
              <span>Quick actions</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-paper-3 border border-rule text-[11px] font-medium text-ink-2">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-paper-2 border border-rule hover:bg-paper-3 text-xs font-medium text-ink transition-colors"
            >
              <span className="w-6 h-6 rounded-pill bg-accent text-accent-ink flex items-center justify-center text-xs font-medium">
                {(profile?.displayName || session.displayName || "U")
                  .charAt(0)
                  .toUpperCase()}
              </span>
              <span>{profile?.displayName ?? session.displayName}</span>
              {isAdmin && (
                <span className="px-1.5 py-0.5 rounded bg-paper-3 text-ink-2 text-[11px] font-medium">
                  Admin
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-pill bg-paper-2 border border-rule hover:bg-paper-3 text-xs font-medium text-ink-2 hover:text-ink transition-colors cursor-pointer"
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

      {/* Mobile Bottom Navigation Bar with Continuous Flowing Brown Accent Line */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-nav-mobile border-t-0">
        <div className="cc-brown-shimmer-track" aria-hidden="true">
          <div className="cc-brown-shimmer-line" />
        </div>
        <div className="px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            const Icon = item.icon;
            const isScan = item.href === "/scan";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center min-w-[56px] py-1.5 rounded-well transition-colors ${
                  isScan
                    ? "px-4 py-2 bg-accent text-accent-ink -mt-4 rounded-pill"
                    : active
                      ? "text-ink"
                      : "text-muted"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium mt-1 leading-none">
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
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
