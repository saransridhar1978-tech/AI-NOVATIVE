"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowRight, KeyRound, Lock, Mail, Sparkles } from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";
import { CrystalModal } from "@/components/ui/CrystalModal";
import { AdminLoginModal } from "@/components/auth/AdminLoginModal";
import { validateEmail } from "@/lib/utils";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

export default function LoginPage() {
  const router = useRouter();
  const { state, backendMode, loginParticipantAsync, pushToast } = useDemoStore();

  const [email, setEmail] = useState("gilded.irony@college.edu");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validateEmail(email)) {
      setError("Please enter a valid Team Email ID.");
      return;
    }
    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    const res = await loginParticipantAsync(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to sign in.");
      return;
    }
    router.push("/dashboard");
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEmail(resetEmail)) {
      pushToast({
        title: "Invalid email address",
        description: "Please enter the registered Team Email ID.",
        tone: "alert",
      });
      return;
    }
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: resetEmail }),
    }).catch(() => null);
    if (res && !res.ok) {
      const data = await res.json().catch(() => ({}));
      pushToast({
        title: "Reset request failed",
        description: data.error || "Please try again shortly.",
        tone: "alert",
      });
      return;
    }
    setResetSent(true);
    pushToast({
      title: backendMode === "supabase" ? "Recovery email requested" : "Reset request simulated",
      description:
        backendMode === "supabase"
          ? "Check your inbox for the Supabase recovery link."
          : "Configure Supabase Auth in .env.local to send live recovery emails.",
      tone: "gold",
    });
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden px-4 py-6 sm:px-8 sm:py-8">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="login"
      />

      {/* Top minimal chrome: ONLY a tiny subtle Lock icon at the extreme top-right */}
      <header className="relative z-20 flex items-center justify-between">
        <BrandMark size="sm" />
        <button
          type="button"
          onClick={() => setAdminModalOpen(true)}
          title="Administrator Access"
          aria-label="Administrator Access"
          className="group flex h-9 w-9 items-center justify-center rounded-full border border-gold-500/28 bg-purple-900/35 text-gold-300/75 backdrop-blur-md transition-all duration-300 hover:border-gold-400/75 hover:bg-purple-800/55 hover:text-gold-200 hover:shadow-[0_0_20px_-4px_rgba(243,191,76,0.5)]"
        >
          <Lock className="h-3.5 w-3.5 transition-transform duration-300 group-hover:scale-110" />
        </button>
      </header>

      {/* Centerpiece Crystal Login Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-col items-center py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mb-7 text-center"
        >
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-300 backdrop-blur-md">
            <Sparkles className="h-3 w-3" />
            <span>Three Rounds · One Crown</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-[0.14em] gold-gradient-text sm:text-5xl">
            AI NOVATIVE
          </h1>
          <p className="mt-1 font-display text-xs font-semibold uppercase tracking-[0.38em] text-gold-300/90 sm:text-sm">
            Meme Maker
          </p>
          <p className="mt-2 font-serif text-lg italic text-purple-200 sm:text-xl">
            Where refined wit meets crystal craftsmanship
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 24, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.72, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="crystal-panel-strong crystal-refract w-full rounded-[2rem] p-6 sm:p-9"
        >
          <div className="relative z-10">
            <div className="mb-6 flex items-center justify-between border-b border-gold-500/18 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-gold-200">
                  Participant Login
                </h2>
                <p className="mt-0.5 text-xs text-purple-300">
                  Sign in with your team credentials
                </p>
              </div>
              <span className="rounded-full border border-purple-300/30 bg-purple-800/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-purple-200">
                {backendMode === "supabase" ? "Live Auth" : "Preview"}
              </span>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <FloatingLabelInput
                label="Team Email ID"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="h-4 w-4" />}
                autoComplete="email"
              />

              <FloatingLabelInput
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<KeyRound className="h-4 w-4" />}
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between pt-0.5 text-xs">
                <span className="text-purple-300/80">
                  {backendMode === "supabase"
                    ? "Secured by Supabase Auth"
                    : "Preview mode · add .env.local for live auth"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetSent(false);
                    setForgotOpen(true);
                  }}
                  className="font-medium text-gold-300 transition-colors hover:text-gold-200"
                >
                  Forgot Password?
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-dashed border-gold-500/65 bg-purple-900/45 px-4 py-2.5 text-xs text-gold-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="crystal-btn-gold mt-2 h-12 w-full text-sm uppercase tracking-[0.22em]"
              >
                <span>{loading ? "Entering Atelier..." : "Login"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 border-t border-gold-500/18 pt-5 text-center">
              <p className="text-xs text-purple-300">
                New three-member squad joining the competition?
              </p>
              <Link
                href="/register"
                className="crystal-btn-glass mt-3 h-11 w-full text-xs font-semibold uppercase tracking-[0.2em] text-gold-200"
              >
                New Team Registration
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Minimal demo team quick-fill chips */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-purple-300"
        >
          <span>Demo teams:</span>
          {[
            { label: "AUR-101 (Round 1)", mail: "gilded.irony@college.edu" },
            { label: "AUR-102 (Finalist)", mail: "velvet.punchline@college.edu" },
            { label: "AUR-108 (Round 2)", mail: "faceted.wit@college.edu" },
          ].map((preset) => (
            <button
              key={preset.mail}
              type="button"
              onClick={() => {
                setEmail(preset.mail);
                setPassword("demo-preview");
                setError(null);
              }}
              className="rounded-full border border-gold-500/25 bg-purple-900/35 px-3 py-1 text-purple-200 transition-colors hover:border-gold-400/60 hover:text-gold-200"
            >
              {preset.label}
            </button>
          ))}
        </motion.div>
      </main>

      <footer className="relative z-10 flex flex-col items-center justify-between gap-2 text-[11px] tracking-[0.16em] text-purple-300/70 sm:flex-row">
        <span>FRONTEND DEMONSTRATION · MOCK AUTHENTICATION ACTIVE</span>
        <span>ROUND 1 · ROUND 2 · FINAL ROUND</span>
      </footer>

      {/* Separate Admin Login Crystal Modal (triggered only by top-right lock icon) */}
      <AdminLoginModal open={adminModalOpen} onClose={() => setAdminModalOpen(false)} />

      {/* Forgot Password Crystal Modal */}
      <CrystalModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Recover Team Access"
        subtitle="Password recovery flow preview (backend mailer connects later)"
        maxWidthClass="max-w-md"
      >
        {resetSent ? (
          <div className="py-4 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/55 bg-gold-500/15 text-gold-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="font-serif text-xl font-semibold text-gold-200">
              Recovery Link Simulated
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-purple-200">
              In production, a secure one-time reset link would be dispatched to{" "}
              <span className="text-gold-300">{resetEmail}</span>. In this frontend prototype, any
              non-empty password signs you in for testing.
            </p>
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="crystal-btn-gold mt-6 h-11 w-full text-xs uppercase tracking-[0.2em]"
            >
              Return to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <p className="text-xs leading-relaxed text-purple-200">
              Enter your registered Team Email ID to preview the password reset confirmation flow.
            </p>
            <FloatingLabelInput
              label="Registered Team Email ID"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              icon={<Mail className="h-4 w-4" />}
            />
            <button
              type="submit"
              className="crystal-btn-gold h-11 w-full text-xs uppercase tracking-[0.2em]"
            >
              Send Reset Request
            </button>
          </form>
        )}
      </CrystalModal>
    </div>
  );
}
