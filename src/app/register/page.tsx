"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Hash,
  KeyRound,
  Mail,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";
import { validateEmail } from "@/lib/utils";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

interface FormState {
  id: string;
  name: string;
  leaderName: string;
  member2Name: string;
  member3Name: string;
  college: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type FormErrors = Partial<Record<keyof FormState | "global", string>>;

export default function RegisterPage() {
  const router = useRouter();
  const { state, backendMode, registerTeamAsync } = useDemoStore();

  const [form, setForm] = useState<FormState>({
    id: "",
    name: "",
    leaderName: "",
    member2Name: "",
    member3Name: "",
    college: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [registeredTeam, setRegisteredTeam] = useState<{ id: string; name: string } | null>(null);

  const setField = (key: keyof FormState, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => ({ ...prev, [key]: undefined, global: undefined }));
  };

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!form.id.trim()) next.id = "Team ID is required (e.g. AUR-204).";
    else if (!/^[A-Za-z0-9-_]{3,16}$/.test(form.id.trim())) {
      next.id = "Use 3–16 letters, numbers, or hyphens.";
    }
    if (!form.name.trim()) next.name = "Team Name is required.";
    if (!form.leaderName.trim()) next.leaderName = "Team Leader Name is required.";
    if (!form.member2Name.trim()) next.member2Name = "Member 2 Name is required (3 members total).";
    if (!form.member3Name.trim()) next.member3Name = "Member 3 Name is required (3 members total).";
    if (!form.college.trim()) next.college = "College Name is required.";
    if (!validateEmail(form.email)) next.email = "Enter a valid Team Email ID.";
    if (form.password.length < 8) next.password = "Password must be at least 8 characters.";
    if (form.confirmPassword !== form.password) next.confirmPassword = "Passwords do not match.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    const res = await registerTeamAsync({
      id: form.id,
      name: form.name,
      leaderName: form.leaderName,
      member2Name: form.member2Name,
      member3Name: form.member3Name,
      college: form.college,
      email: form.email,
      password: form.password,
      confirmPassword: form.confirmPassword,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrors({ global: res.error });
      return;
    }
    setRegisteredTeam({
      id: res.team?.id ?? form.id.toUpperCase(),
      name: res.team?.name ?? form.name,
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-6 sm:px-8 sm:py-8">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="login"
      />

      <header className="relative z-20 mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/">
          <BrandMark size="sm" />
        </Link>
        <Link href="/" className="crystal-btn-glass px-4 py-2 text-xs uppercase tracking-[0.18em]">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Login</span>
        </Link>
      </header>

      <main className="relative z-10 mx-auto mt-8 max-w-3xl pb-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-7 text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-purple-900/40 px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-300">
            <Users className="h-3 w-3" />
            <span>Strictly Three Members Per Team</span>
          </span>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-[0.12em] gold-gradient-text sm:text-4xl">
            Team Registration
          </h1>
          <p className="mt-2 font-serif text-lg italic text-purple-200">
            Register your trio for the three-round crystal meme challenge
          </p>
        </motion.div>

        {registeredTeam ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="crystal-panel-strong crystal-refract relative overflow-hidden rounded-[2rem] p-8 text-center sm:p-12"
          >
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: [0.8, 1.15, 1], opacity: 1 }}
              transition={{ duration: 0.7 }}
              className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl border border-gold-300/70 bg-gradient-to-br from-gold-500/30 to-purple-700/45 text-gold-200 shadow-[0_0_55px_rgba(243,191,76,0.5)]"
            >
              <CheckCircle2 className="h-12 w-12" />
            </motion.div>
            <h2 className="font-display text-2xl font-semibold tracking-[0.14em] gold-static-text sm:text-3xl">
              Registration Complete
            </h2>
            <p className="mt-3 font-serif text-xl text-purple-100">
              Welcome to AI NOVATIVE – MEME MAKER, <span className="text-gold-300">{registeredTeam.name}</span>
            </p>
            <p className="mt-2 text-xs uppercase tracking-[0.22em] text-purple-300">
              Team ID: {registeredTeam.id} · Stored locally in demo state
            </p>
            <p className="mx-auto mt-5 max-w-md text-xs leading-relaxed text-purple-200/85">
              Your three-member team profile is ready and signed in for this frontend preview.
              Real backend persistence and authentication will connect in the next stage.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="crystal-btn-gold h-12 px-8 text-xs uppercase tracking-[0.22em]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Enter Participant Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="crystal-panel-strong crystal-refract rounded-[2rem] p-6 sm:p-10"
            noValidate
          >
            <div className="relative z-10 space-y-6">
              {/* Group 1: Team Identity */}
              <div>
                <h2 className="mb-4 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Team Identity</span>
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FloatingLabelInput
                    label="Team ID (e.g. AUR-204)"
                    value={form.id}
                    onChange={(e) => setField("id", e.target.value.toUpperCase())}
                    error={errors.id}
                    icon={<Hash className="h-4 w-4" />}
                  />
                  <FloatingLabelInput
                    label="Team Name"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    error={errors.name}
                    icon={<Sparkles className="h-4 w-4" />}
                  />
                </div>
                <div className="mt-4">
                  <FloatingLabelInput
                    label="College Name"
                    value={form.college}
                    onChange={(e) => setField("college", e.target.value)}
                    error={errors.college}
                    icon={<Building2 className="h-4 w-4" />}
                  />
                </div>
              </div>

              {/* Group 2: Exactly Three Members */}
              <div className="border-t border-gold-500/18 pt-6">
                <h2 className="mb-4 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">
                  <Users className="h-3.5 w-3.5" />
                  <span>Team Trio (Exactly 3 Members)</span>
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FloatingLabelInput
                    label="Team Leader Name"
                    value={form.leaderName}
                    onChange={(e) => setField("leaderName", e.target.value)}
                    error={errors.leaderName}
                    icon={<User className="h-4 w-4" />}
                  />
                  <FloatingLabelInput
                    label="Team Member 2 Name"
                    value={form.member2Name}
                    onChange={(e) => setField("member2Name", e.target.value)}
                    error={errors.member2Name}
                    icon={<User className="h-4 w-4" />}
                  />
                  <FloatingLabelInput
                    label="Team Member 3 Name"
                    value={form.member3Name}
                    onChange={(e) => setField("member3Name", e.target.value)}
                    error={errors.member3Name}
                    icon={<User className="h-4 w-4" />}
                  />
                </div>
              </div>

              {/* Group 3: Portal Access Credentials */}
              <div className="border-t border-gold-500/18 pt-6">
                <h2 className="mb-4 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.24em] text-gold-300">
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Portal Credentials (Demo Preview)</span>
                </h2>
                <div className="space-y-4">
                  <FloatingLabelInput
                    label="Team Email ID"
                    type="email"
                    value={form.email}
                    onChange={(e) => setField("email", e.target.value)}
                    error={errors.email}
                    icon={<Mail className="h-4 w-4" />}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FloatingLabelInput
                      label="Password"
                      type="password"
                      value={form.password}
                      onChange={(e) => setField("password", e.target.value)}
                      error={errors.password}
                      icon={<KeyRound className="h-4 w-4" />}
                    />
                    <FloatingLabelInput
                      label="Confirm Password"
                      type="password"
                      value={form.confirmPassword}
                      onChange={(e) => setField("confirmPassword", e.target.value)}
                      error={errors.confirmPassword}
                      icon={<KeyRound className="h-4 w-4" />}
                    />
                  </div>
                </div>
              </div>

              {errors.global && (
                <div className="rounded-xl border border-dashed border-gold-500/65 bg-purple-900/45 px-4 py-3 text-xs text-gold-200">
                  {errors.global}
                </div>
              )}

              <div className="flex flex-col items-center justify-between gap-4 border-t border-gold-500/18 pt-6 sm:flex-row">
                <p className="text-[11px] text-purple-300/85">
                  {backendMode === "supabase"
                    ? "Your account & 3-member roster are persisted securely in Supabase."
                    : "Preview mode — connect Supabase env vars in .env.local for live persistence."}
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="crystal-btn-gold h-12 w-full px-8 text-xs uppercase tracking-[0.22em] sm:w-auto"
                >
                  <span>{submitting ? "Creating Crystal Profile..." : "Register Team"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </main>
    </div>
  );
}
