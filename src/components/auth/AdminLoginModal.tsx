"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, Shield, User } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
}

export function AdminLoginModal({ open, onClose }: AdminLoginModalProps) {
  const router = useRouter();
  const { loginAdminAsync } = useDemoStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim()) {
      setError("Please enter an administrator username.");
      return;
    }
    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    const res = await loginAdminAsync(username, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to sign in.");
      return;
    }
    onClose();
    router.push(res.mustChangePassword ? "/admin/admins" : "/admin");
  };

  return (
    <CrystalModal
      open={open}
      onClose={onClose}
      title="Curator Access"
      subtitle="Restricted administrator portal"
      maxWidthClass="max-w-md"
    >
      <div className="mb-5 flex items-center gap-3 rounded-2xl border border-gold-500/25 bg-purple-900/35 p-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-500/12 text-gold-300">
          <Shield className="h-5 w-5" />
        </div>
        <p className="text-xs leading-relaxed text-purple-200">
          Authorized competition curators only. Enter your administrator credentials to access
          competition controls.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <FloatingLabelInput
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          icon={<User className="h-4 w-4" />}
          autoComplete="username"
        />
        <FloatingLabelInput
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          icon={<KeyRound className="h-4 w-4" />}
          autoComplete="current-password"
        />

        {error && (
          <div className="rounded-xl border border-dashed border-gold-500/65 bg-purple-900/45 px-3.5 py-2.5 text-xs text-gold-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="crystal-btn-gold h-12 w-full text-sm uppercase tracking-[0.2em]"
        >
          <Lock className="h-4 w-4" />
          <span>{submitting ? "Verifying..." : "Login"}</span>
        </button>
      </form>
    </CrystalModal>
  );
}
