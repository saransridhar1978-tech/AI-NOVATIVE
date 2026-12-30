"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Award,
  CheckSquare,
  Clock,
  ExternalLink,
  FileText,
  Gavel,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { cn, formatHMS } from "@/lib/utils";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard Overview", icon: LayoutDashboard },
  { href: "/admin/teams", label: "Team Management", icon: Users },
  { href: "/admin/rounds", label: "Round Management", icon: Layers },
  { href: "/admin/questions", label: "Question Management", icon: FileText },
  { href: "/admin/timers", label: "Timer Management", icon: Clock },
  { href: "/admin/activity", label: "Participant Activity", icon: Activity },
  { href: "/admin/submissions", label: "Meme Submissions", icon: Images },
  { href: "/admin/shortlisting", label: "Shortlisting", icon: CheckSquare },
  { href: "/admin/judging", label: "Judging and Scoring", icon: Gavel },
  { href: "/admin/leaderboard", label: "Results and Leaderboard", icon: Trophy },
  { href: "/admin/admins", label: "Admin Management", icon: ShieldCheck },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, currentAdmin, getRemainingSeconds, logoutAsync } = useDemoStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Do not wrap the standalone /admin/login page in the sidebar shell
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const activeCurator = currentAdmin;
  const broadcastRound = state.settings.activeBroadcastRound;
  const broadcastTimer = state.timers[broadcastRound];
  const liveRemaining = formatHMS(getRemainingSeconds(broadcastRound));

  const handleLogout = () => {
    void logoutAsync().then(() => router.push("/"));
  };

  const renderNavList = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200",
              isActive
                ? "text-gold-200"
                : "text-purple-200/80 hover:bg-purple-800/35 hover:text-purple-100"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="admin-sidebar-active"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-xl border border-gold-500/45 bg-gradient-to-r from-gold-500/18 via-purple-700/35 to-transparent shadow-[inset_2px_0_0_#f3bf4c,0_0_20px_-8px_rgba(243,191,76,0.45)]"
              />
            )}
            <Icon
              className={cn(
                "relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                isActive ? "text-gold-300" : "text-purple-300 group-hover:text-gold-300"
              )}
            />
            <span className="relative z-10 truncate">{item.label}</span>
          </Link>
        );
      })}

      <div className="mt-auto pt-4">
        <div className="mb-3 h-px bg-gold-500/15" />
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl border border-gold-500/18 bg-charcoal-950/45 px-3.5 py-2.5 text-[13px] font-medium text-purple-200 transition-all hover:border-gold-400/55 hover:bg-purple-900/45 hover:text-gold-200"
        >
          <LogOut className="h-4 w-4 shrink-0 text-gold-400/80" />
          <span>Logout</span>
        </button>
      </div>
    </nav>
  );

  return (
    <div className="relative flex min-h-screen overflow-x-clip">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="admin"
      />

      {/* Desktop Fixed Crystal Sidebar */}
      <aside className="sticky top-0 z-30 hidden h-screen w-68 shrink-0 flex-col border-r border-gold-500/20 bg-charcoal-900/80 backdrop-blur-2xl lg:flex xl:w-72">
        <div className="border-b border-gold-500/18 px-5 py-5">
          <Link href="/admin">
            <BrandMark size="sm" />
          </Link>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-purple-900/40 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-gold-300">
            <Award className="h-2.5 w-2.5" />
            <span>Curator Admin Portal</span>
          </div>
        </div>
        {renderNavList()}
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-charcoal-950/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="crystal-panel-strong relative z-10 flex h-full w-72 flex-col border-r border-gold-500/30"
            >
              <div className="flex items-center justify-between border-b border-gold-500/18 px-5 py-4">
                <BrandMark size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close sidebar"
                  className="crystal-btn-glass h-8 w-8 rounded-lg p-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavList(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Utility Glass Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-gold-500/18 bg-charcoal-900/72 px-4 py-3 backdrop-blur-2xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="crystal-btn-glass h-9 w-9 rounded-xl p-0 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden items-center gap-2 rounded-full border border-gold-500/24 bg-purple-900/35 px-3.5 py-1.5 text-[11px] sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-400 shadow-[0_0_8px_#f3bf4c]" />
              <span className="uppercase tracking-[0.18em] text-purple-200">
                R{broadcastRound} Timer · {broadcastTimer.status}
              </span>
              <span className="font-display font-semibold tabular-nums-gold text-gold-300">
                {liveRemaining.formatted}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="crystal-btn-glass h-9 rounded-xl px-3.5 text-[11px] uppercase tracking-[0.14em]"
            >
              <span className="hidden sm:inline">Participant View</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <div className="flex items-center gap-2.5 rounded-xl border border-gold-500/28 bg-purple-900/40 px-3 py-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-gold-400/35 to-purple-700/55 font-display text-xs font-semibold text-gold-200">
                {activeCurator?.displayName[0] ?? "A"}
              </div>
              <div className="hidden leading-tight sm:block">
                <p className="text-xs font-semibold text-gold-200">
                  {activeCurator?.displayName ?? "Curator"}
                </p>
                <p className="text-[10px] text-purple-300">
                  {activeCurator ? `@${activeCurator.username}` : "Verifying..."}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {currentAdmin?.mustChangePassword && pathname !== "/admin/admins" && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/55 bg-gold-500/12 px-5 py-3 text-xs">
              <span className="text-gold-200">
                Security Notice: Please rotate your initial administrator password to an
                independent credential.
              </span>
              <Link href="/admin/admins" className="crystal-btn-gold h-8 px-4 text-[10px] uppercase tracking-[0.16em]">
                Change Password
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
