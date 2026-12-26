"use client";

import React, { useState } from "react";
import { CheckCircle2, Layers, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { ConfirmCrystalModal } from "@/components/ui/CrystalModal";
import { cn } from "@/lib/utils";

const BACKEND_CONTRACTS = [
  { name: "AuthServiceContract", status: "Mocked Locally", detail: "Participant & 3 fixed admin logins + first-login password rotation." },
  { name: "SubmissionStorageContract", status: "Mocked Locally", detail: "File upload URL generation for JPG/JPEG/PNG/WEBP meme entries." },
  { name: "TimerSyncContract", status: "Mocked Locally", detail: "Server-authoritative timestamp synchronization across connected clients." },
  { name: "CompetitionManagementContract", status: "Mocked Locally", detail: "Round states, sequential shortlisting, judging scores, winner publication." },
];

export default function AdminSettingsPage() {
  const { state, backendMode, updateSettings, clearLocalUploads, resetDemoData, pushToast } =
    useDemoStore();
  const [bannerDraft, setBannerDraft] = useState(state.settings.announcementBanner);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
          Atelier Configuration
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
          Settings
        </h1>
        <p className="mt-1 text-sm text-purple-200/85">
          Control crystal motion accessibility, dashboard announcements, and local demo data.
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
              onClick={() =>
                updateSettings({ reducedMotion: !state.settings.reducedMotion })
              }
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
              <p className="text-sm font-semibold text-purple-100">Ambient 3D Particles &amp; Crystals</p>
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

      {/* Backend Integration Readiness Matrix */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
            <Layers className="h-4 w-4 text-gold-300" />
            <span>Supabase Backend &amp; Free-Plan Status</span>
          </h2>
          <span className="rounded-full border border-gold-400/60 bg-gold-500/18 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-200">
            {backendMode === "supabase" ? "Supabase Live Connected" : "Local Preview · Awaiting Env Keys"}
          </span>
        </div>
        <p className="mb-5 text-xs text-purple-300">
          Schema, RLS policies, private Storage bucket (5 MB cap + auto WebP compression),
          selective Realtime, and REST APIs are implemented. Provide{" "}
          <code className="text-gold-300">.env.local</code> values from{" "}
          <code className="text-gold-300">.env.example</code> to activate live persistence.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {BACKEND_CONTRACTS.map((item) => (
            <div
              key={item.name}
              className="rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-gold-200">{item.name}</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-300/35 bg-purple-800/40 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-purple-200">
                  <CheckCircle2 className="h-2.5 w-2.5 text-gold-300" />
                  {backendMode === "supabase" ? "Live" : "Ready"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-purple-300">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Free-Plan Storage Quota Monitor */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
            Free-Plan Storage Allowance Monitor
          </h2>
          <span className="text-xs font-semibold text-gold-300">
            {(
              state.submissions.reduce((sum, s) => sum + s.fileSizeKb, 0) / 1024
            ).toFixed(2)}{" "}
            MB / 1024 MB ({state.submissions.length} files)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-gold-500/20 bg-charcoal-950/70">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-400 via-gold-500 to-gold-200"
            style={{
              width: `${Math.min(
                100,
                Math.max(
                  1,
                  (state.submissions.reduce((sum, s) => sum + s.fileSizeKb, 0) /
                    (1024 * 1024)) *
                    100
                )
              )}%`,
            }}
          />
        </div>
        <p className="mt-2.5 text-xs text-purple-300">
          Buckets configured in migrations: <code className="text-gold-300">team-memes</code>{" "}
          (private, 5 MB max + auto WebP compression),{" "}
          <code className="text-gold-300">round-assets</code>, and{" "}
          <code className="text-gold-300">website-assets</code>. Submissions are never silently
          deleted.
        </p>
      </section>

      {/* Demo Data Management */}
      <section className="crystal-panel rounded-3xl p-6 sm:p-7">
        <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.22em] text-gold-200">
          Local Demonstration Data
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="crystal-btn-glass h-10 px-5 text-xs uppercase tracking-[0.16em]"
          >
            <Trash2 className="h-3.5 w-3.5 text-gold-300" />
            <span>Clear Uploaded Demo Files</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="crystal-btn-glass h-10 border-dashed px-5 text-xs uppercase tracking-[0.16em] text-gold-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset All Mock Data</span>
          </button>
        </div>
      </section>

      <ConfirmCrystalModal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={clearLocalUploads}
        title="Clear Local Uploads?"
        description="Removes any images you uploaded during this browser demo while keeping the seeded exhibition memes intact."
        confirmLabel="Clear Uploads"
      />
      <ConfirmCrystalModal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Reset All Demonstration Data?"
        description="Restores the initial 10 teams, 3 rounds, timers, submissions, scores, and 3 administrator accounts in localStorage."
        confirmLabel="Reset Demo State"
      />
    </div>
  );
}
