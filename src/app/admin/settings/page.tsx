"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Layers, Sparkles } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { cn } from "@/lib/utils";

const SYSTEM_SERVICES = [
  { name: "Participant & Curator Auth", detail: "Encrypted session auth with 3 fixed admin accounts and first-login password rotation." },
  { name: "Private Meme Storage", detail: "Supabase Storage bucket (team-memes) with 5 MB cap, MIME validation, and WebP compression." },
  { name: "Live Timer & Round Sync", detail: "Server-authoritative countdown timestamps pushed selectively via Realtime." },
  { name: "Competition & Judging Engine", detail: "RLS-protected round eligibility, shortlisting gates, scoring, and results publication." },
];

export default function AdminSettingsPage() {
  const { state, backendMode, updateSettings, pushToast } = useDemoStore();
  const [bannerDraft, setBannerDraft] = useState(state.settings.announcementBanner);
  const [storageStats, setStorageStats] = useState<{
    fileCount: number;
    usedBytes: number;
    limitBytes: number;
    percentUsed: number;
    warningLevel: string;
  } | null>(null);

  useEffect(() => {
    setBannerDraft(state.settings.announcementBanner);
  }, [state.settings.announcementBanner]);

  useEffect(() => {
    if (backendMode !== "supabase") return;
    fetch("/api/admin/storage-usage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok) {
          setStorageStats({
            fileCount: Number(data.fileCount ?? 0),
            usedBytes: Number(data.usedBytes ?? 0),
            limitBytes: Number(data.limitBytes ?? 1024 * 1024 * 1024),
            percentUsed: Number(data.percentUsed ?? 0),
            warningLevel: String(data.warningLevel ?? "healthy"),
          });
        }
      })
      .catch(() => null);
  }, [backendMode, state.submissions.length]);

  const usedMb = storageStats
    ? (storageStats.usedBytes / (1024 * 1024)).toFixed(2)
    : (state.submissions.reduce((sum, s) => sum + s.fileSizeKb, 0) / 1024).toFixed(2);
  const limitMb = storageStats ? Math.round(storageStats.limitBytes / (1024 * 1024)) : 1024;
  const fileCount = storageStats ? storageStats.fileCount : state.submissions.length;
  const pct = storageStats
    ? Math.min(100, storageStats.percentUsed)
    : Math.min(
        100,
        (state.submissions.reduce((sum, s) => sum + s.fileSizeKb, 0) / (1024 * 1024)) * 100
      );

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Event Configuration
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Settings
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Control crystal motion accessibility, dashboard announcements, and storage health.
        </p>
      </div>

      {/* Motion & Visual Effects */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <h2 className="mb-5 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
          <Sparkles className="h-4 w-4 text-gold-300" />
          <span>Crystal 3D &amp; Motion Preferences</span>
        </h2>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4">
            <div>
              <p className="text-sm font-semibold text-purple-100">Reduced Motion Mode</p>
              <p className="mt-0.5 text-xs text-purple-300">
                Pauses rotating WebGL crystals, specular sweeps, and 3D hover tilting while
                preserving the static luxury palette.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateSettings({ reducedMotion: !state.settings.reducedMotion })}
              className={cn(
                "h-9 rounded-full border px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-all",
                state.settings.reducedMotion
                  ? "border-gold-400/80 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/25 bg-purple-900/40 text-purple-200"
              )}
            >
              {state.settings.reducedMotion ? "Enabled" : "Off"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4">
            <div>
              <p className="text-sm font-semibold text-purple-100">
                Ambient 3D Particles &amp; Crystals
              </p>
              <p className="mt-0.5 text-xs text-purple-300">
                Toggle the floating Three.js background crystal scene for lower-power devices.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSettings({ particlesEnabled: !state.settings.particlesEnabled })
              }
              className={cn(
                "h-9 rounded-full border px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-all",
                state.settings.particlesEnabled
                  ? "border-gold-400/80 bg-gold-500/20 text-gold-200"
                  : "border-gold-500/25 bg-purple-900/40 text-purple-200"
              )}
            >
              {state.settings.particlesEnabled ? "Active" : "Paused"}
            </button>
          </div>
        </div>
      </section>

      {/* Participant Announcement Banner */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
          Participant Dashboard Announcement
        </h2>
        <textarea
          rows={3}
          value={bannerDraft}
          onChange={(e) => setBannerDraft(e.target.value)}
          className="crystal-input p-4 text-sm"
        />
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => {
              updateSettings({ announcementBanner: bannerDraft.trim() });
              pushToast({
                title: "Announcement saved",
                description: "Reflected immediately on the Participant Dashboard.",
                tone: "gold",
              });
            }}
            className="crystal-btn-gold h-10 px-6 text-xs uppercase tracking-[0.18em]"
          >
            Update Banner
          </button>
        </div>
      </section>

      {/* Live Infrastructure Status */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
            <Layers className="h-4 w-4 text-gold-300" />
            <span>Platform Infrastructure Status</span>
          </h2>
          <span className="rounded-full border border-gold-400/60 bg-gold-500/18 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-200">
            {backendMode === "supabase" ? "Production Connected" : "Offline"}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SYSTEM_SERVICES.map((item) => (
            <div
              key={item.name}
              className="rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-gold-200">{item.name}</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-300/35 bg-purple-800/40 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-purple-200">
                  <CheckCircle2 className="h-2.5 w-2.5 text-gold-300" />
                  {backendMode === "supabase" ? "Live" : "Offline"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-purple-300">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Storage Allowance Monitor */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
            Storage Allowance Monitor
          </h2>
          <span className="text-xs font-semibold text-gold-300">
            {usedMb} MB / {limitMb} MB ({fileCount} {fileCount === 1 ? "file" : "files"})
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-gold-500/20 bg-charcoal-950/70">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-400 via-gold-500 to-gold-200 transition-all duration-500"
            style={{ width: `${Math.max(fileCount > 0 ? 1 : 0, pct)}%` }}
          />
        </div>
        <p className="mt-2.5 text-xs text-purple-300">
          Active buckets: <code className="text-gold-300">team-memes</code> (private, 5 MB max +
          auto WebP compression), <code className="text-gold-300">round-assets</code>, and{" "}
          <code className="text-gold-300">website-assets</code>. Submissions are never deleted
          automatically.
        </p>
      </section>
    </div>
  );
}
