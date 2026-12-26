"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { ArrowLeft, KeyRound, Lock, Shield, User } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

export default function AdminLoginPage() {
  const router = useRouter();
  const { state, loginAdminAsync } = useDemoStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password.trim()) {
      setError("Please enter username and password.");
      return;
    }
    setSubmitting(true);
    const res = await loginAdminAsync(username, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to sign in.");
      return;
    }
    router.push(res.mustChangePassword ? "/admin/admins" : "/admin");
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between px-4 py-6 sm:px-8">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="login"
      />
      <header className="relative z-20 flex items-center justify-between">
        <Link href="/">
          <BrandMark size="sm" />
        </Link>
        <Link href="/" className="crystal-btn-glass px-4 py-2 text-xs uppercase tracking-[0.18em]">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Participant Login</span>
        </Link>
      </header>
      <main className="relative z-10 mx-auto w-full max-w-md py-12">
        <div className="crystal-panel-strong crystal-refract rounded-[2rem] p-8">
          <div className="relative z-10">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gold-500/45 bg-gold-500/15 text-gold-300">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-serif text-2xl font-semibold gold-static-text">
                  Curator Access
                </h1>
                <p className="text-xs text-purple-300">Restricted Administrator Portal</p>
              </div>
            </div>
            <p className="mb-5 rounded-xl border border-gold-500/20 bg-purple-900/35 p-3 text-xs leading-relaxed text-purple-200">
              Authorized competition curators only. Sign in with your administrator username and
              password.
            </p>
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
                className="crystal-btn-gold h-12 w-full text-xs uppercase tracking-[0.2em]"
              >
                <Lock className="h-4 w-4" />
                <span>{submitting ? "Verifying..." : "Login"}</span>
              </button>
            </form>
          </div>
        </div>
      </main>
      <div />
    </div>
  );
}
