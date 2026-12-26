"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Eye, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { AdminAccount } from "@/types/competition";

export default function AdminManagementPage() {
  const router = useRouter();
  const { state, backendMode, currentAdmin, changeAdminOwnPasswordAsync, logoutAsync } =
    useDemoStore();
  const [inspectAdmin, setInspectAdmin] = useState<AdminAccount | null>(null);
  const [activityAdmin, setActivityAdmin] = useState<AdminAccount | null>(null);
  const [passwordAdmin, setPasswordAdmin] = useState<AdminAccount | null>(null);

  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);

  const adminActivity = useMemo(() => {
    if (!activityAdmin) return [];
    return state.activities.filter(
      (a) =>
        a.actor.toLowerCase() === activityAdmin.displayName.toLowerCase() ||
        a.actor.toLowerCase() === activityAdmin.username.toLowerCase()
    );
  }, [state.activities, activityAdmin]);

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (!passwordAdmin) return;
    if (!currentPwd.trim()) {
      setPwdError("Enter current password to verify.");
      return;
    }
    if (newPwd.length < 8) {
      setPwdError("Choose a new password of at least 8 characters.");
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError("New password and confirmation do not match.");
      return;
    }
    const res = await changeAdminOwnPasswordAsync(
      passwordAdmin.username,
      currentPwd,
      newPwd,
      confirmPwd
    );
    if (!res.ok) {
      setPwdError(res.error ?? "Unable to update password.");
      return;
    }
    setCurrentPwd("");
    setNewPwd("");
    setConfirmPwd("");
    setPasswordAdmin(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            Fixed Curators (3 Accounts)
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[0.06em] gold-gradient-text">
            Admin Management
          </h1>
          <p className="mt-1 text-sm text-purple-200/85">
            Exactly three administrator identities are configured. Passwords are never stored or
            displayed in the client interface.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void logoutAsync().then(() => router.push("/"));
          }}
          className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
        >
          <LogOut className="h-3.5 w-3.5 text-gold-300" />
          <span>Logout</span>
        </button>
      </div>

      {/* Three Fixed Admin Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {state.admins.map((admin) => {
          const isCurrent = currentAdmin?.username === admin.username;
          return (
            <section
              key={admin.id}
              className="crystal-panel-strong crystal-refract flex flex-col justify-between rounded-[2rem] p-6"
            >
              <div className="relative z-10">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/55 bg-gradient-to-br from-gold-500/28 to-purple-800/60 font-display text-2xl font-semibold text-gold-200 shadow-[0_0_24px_-8px_rgba(243,191,76,0.5)]">
                    {admin.displayName[0]}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusBadge variant={admin.status} />
                    {isCurrent && (
                      <span className="rounded-full border border-gold-400/45 bg-gold-500/12 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-gold-300">
                        Active Session
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="font-display text-2xl font-semibold text-gold-200">
                  {admin.displayName}
                </h2>
                <p className="text-xs font-medium text-purple-300">@{admin.username}</p>
                <p className="mt-2 font-serif text-base italic text-purple-200">{admin.role}</p>

                <div className="mt-5 space-y-2.5 rounded-2xl border border-gold-500/16 bg-charcoal-950/48 p-4 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-purple-300">Last Login</span>
                    <span className="text-purple-100">{formatRelativeTime(admin.lastLoginAt)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-purple-300">Password Status</span>
                    <span
                      className={
                        admin.passwordChanged ? "font-semibold text-gold-300" : "text-purple-200"
                      }
                    >
                      {admin.passwordChanged ? "Updated Independently" : "Pending First Change"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 space-y-2">
                <button
                  type="button"
                  onClick={() => setInspectAdmin(admin)}
                  className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5 text-gold-300" />
                  <span>View Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPwdError(null);
                    setCurrentPwd("");
                    setNewPwd("");
                    setConfirmPwd("");
                    setPasswordAdmin(admin);
                  }}
                  className="crystal-btn-gold h-9 w-full justify-start px-3.5 text-xs"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Change Own Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivityAdmin(admin)}
                  className="crystal-btn-glass h-9 w-full justify-start px-3.5 text-xs"
                >
                  <Activity className="h-3.5 w-3.5 text-gold-300" />
                  <span>View Activity</span>
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* View Account Modal */}
      <CrystalModal
        open={Boolean(inspectAdmin)}
        onClose={() => setInspectAdmin(null)}
        title={inspectAdmin ? `${inspectAdmin.displayName} (@${inspectAdmin.username})` : ""}
        subtitle="Fixed Administrator Identity"
        maxWidthClass="max-w-md"
      >
        {inspectAdmin && (
          <div className="space-y-4 text-sm text-purple-200">
            <div className="flex items-center gap-3 rounded-2xl border border-gold-500/24 bg-purple-900/35 p-4">
              <ShieldCheck className="h-6 w-6 text-gold-300" />
              <p className="text-xs leading-relaxed">
                Each administrator maintains an independent password after the mandatory first-login
                rotation once backend authentication is connected.
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <p>
                <span className="text-purple-300">Role:</span> {inspectAdmin.role}
              </p>
              <p>
                <span className="text-purple-300">Last Login:</span>{" "}
                {formatDateTime(inspectAdmin.lastLoginAt)}
              </p>
              <p>
                <span className="text-purple-300">Password Updated:</span>{" "}
                {inspectAdmin.passwordUpdatedAt
                  ? formatDateTime(inspectAdmin.passwordUpdatedAt)
                  : "Awaiting first backend password change"}
              </p>
            </div>
          </div>
        )}
      </CrystalModal>

      {/* Change Own Password Modal (Mock UI only — never persists plaintext password) */}
      <CrystalModal
        open={Boolean(passwordAdmin)}
        onClose={() => setPasswordAdmin(null)}
        title={passwordAdmin ? `Change Password — ${passwordAdmin.displayName}` : ""}
        subtitle={
          backendMode === "supabase"
            ? "Updates your independent Supabase Auth password securely"
            : "Preview simulation · connect Supabase to rotate real credentials"
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handlePasswordChangeSubmit} className="space-y-4">
          <FloatingLabelInput
            label="Current Password"
            type="password"
            value={currentPwd}
            onChange={(e) => setCurrentPwd(e.target.value)}
            icon={<KeyRound className="h-4 w-4" />}
          />
          <FloatingLabelInput
            label="New Independent Password"
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            icon={<KeyRound className="h-4 w-4" />}
          />
          <FloatingLabelInput
            label="Confirm New Password"
            type="password"
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            icon={<KeyRound className="h-4 w-4" />}
          />
          {pwdError && (
            <div className="rounded-xl border border-dashed border-gold-500/65 bg-purple-900/45 px-3.5 py-2.5 text-xs text-gold-200">
              {pwdError}
            </div>
          )}
          <button
            type="submit"
            className="crystal-btn-gold h-11 w-full text-xs uppercase tracking-[0.2em]"
          >
            Simulate Password Update
          </button>
        </form>
      </CrystalModal>

      {/* Admin Activity Drawer */}
      <CrystalModal
        open={Boolean(activityAdmin)}
        onClose={() => setActivityAdmin(null)}
        title={activityAdmin ? `${activityAdmin.displayName}'s Activity` : ""}
        variant="drawer"
      >
        {adminActivity.length === 0 ? (
          <p className="text-sm text-purple-300">No recent actions recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {adminActivity.map((act) => (
              <div
                key={act.id}
                className="rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-3.5 text-xs"
              >
                <p className="text-purple-100">{act.message}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-purple-300">
                  {formatRelativeTime(act.timestamp)}
                </p>
              </div>
            ))}
          </div>
        )}
      </CrystalModal>
    </div>
  );
}
