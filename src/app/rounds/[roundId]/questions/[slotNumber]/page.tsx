"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  ImagePlus,
  Lock,
  RefreshCw,
  ScrollText,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { useDemoStore } from "@/context/DemoStoreContext";
import { BrandMark } from "@/components/ui/BrandMark";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { FloatingLabelInput } from "@/components/ui/FloatingLabelInput";
import { ConfirmCrystalModal } from "@/components/ui/CrystalModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatDateTime } from "@/lib/utils";
import type { RoundId } from "@/types/competition";

const CrystalBackdrop = dynamic(
  () => import("@/components/three/CrystalBackdrop").then((m) => m.CrystalBackdrop),
  { ssr: false }
);

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;

export default function QuestionSubmissionPage({
  params,
}: {
  params: Promise<{ roundId: string; slotNumber: string }>;
}) {
  const { roundId: rawRoundId, slotNumber: rawSlot } = use(params);
  const parsedRound = Number(rawRoundId);
  const validRoundId: RoundId = parsedRound === 2 ? 2 : parsedRound === 3 ? 3 : 1;
  const maxSlots = validRoundId === 1 ? 5 : validRoundId === 2 ? 3 : 2;
  const parsedSlot = Number(rawSlot);
  const isValidSlot = Number.isInteger(parsedSlot) && parsedSlot >= 1 && parsedSlot <= maxSlots;

  const router = useRouter();
  const {
    state,
    hydrated,
    currentTeam,
    getRemainingSeconds,
    submitMemeWithStorageAsync,
    pushToast,
  } = useDemoStore();

  useEffect(() => {
    if (hydrated && !currentTeam && state.session.role === "guest") {
      router.replace("/");
    }
  }, [hydrated, currentTeam, state.session.role, router]);

  const round = state.rounds[validRoundId];
  const timer = state.timers[validRoundId];
  const remaining = getRemainingSeconds(validRoundId);

  const publishedRoundQuestions = useMemo(
    () =>
      state.questions
        .filter((q) => q.roundId === validRoundId && q.status === "published")
        .sort((a, b) => a.slotNumber - b.slotNumber),
    [state.questions, validRoundId]
  );

  const activeQuestion = useMemo(
    () =>
      isValidSlot
        ? publishedRoundQuestions.find((q) => q.slotNumber === parsedSlot) ?? null
        : null,
    [isValidSlot, publishedRoundQuestions, parsedSlot]
  );

  const existingSub = useMemo(
    () =>
      currentTeam && activeQuestion
        ? state.submissions.find(
            (s) =>
              s.teamId === currentTeam.id &&
              s.roundId === validRoundId &&
              s.questionId === activeQuestion.id
          )
        : undefined,
    [state.submissions, currentTeam, validRoundId, activeQuestion]
  );

  const nextPendingQuestion = useMemo(() => {
    if (!currentTeam) return null;
    return (
      publishedRoundQuestions.find(
        (q) =>
          q.id !== activeQuestion?.id &&
          !state.submissions.some(
            (s) =>
              s.teamId === currentTeam.id &&
              s.roundId === validRoundId &&
              s.questionId === q.id
          )
      ) ?? null
    );
  }, [currentTeam, publishedRoundQuestions, activeQuestion, state.submissions, validRoundId]);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileMeta, setFileMeta] = useState<{
    name: string;
    type: string;
    sizeKb: number;
  } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compressionNote, setCompressionNote] = useState<string | null>(null);
  const [submittingFinal, setSubmittingFinal] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittedCelebration, setSubmittedCelebration] = useState(false);
  const [loadedSubId, setLoadedSubId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (existingSub && loadedSubId !== existingSub.id) {
      setTitle(existingSub.title);
      setCaption(existingSub.caption ?? "");
      setPreviewUrl(existingSub.imageUrl || null);
      setFileMeta({
        name: existingSub.fileName,
        type: existingSub.fileType,
        sizeKb: existingSub.fileSizeKb,
      });
      setLoadedSubId(existingSub.id);
    }
  }, [existingSub, loadedSubId]);

  const processFile = useCallback(
    (file: File) => {
      setUploadError(null);
      if (!ALLOWED_TYPES.has(file.type.toLowerCase()) && !ALLOWED_EXT.test(file.name)) {
        setUploadError("Unsupported format. Please upload JPG, JPEG, PNG, or WEBP only.");
        return;
      }
      if (file.size > round.maxFileSizeMb * 1024 * 1024) {
        setUploadError(`File exceeds the ${round.maxFileSizeMb} MB limit.`);
        return;
      }

      setUploading(true);
      setUploadProgress(15);
      setSelectedFile(file);
      setCompressionNote(null);

      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : null;
        let pct = 35;
        const interval = window.setInterval(() => {
          pct += 25;
          if (pct >= 100) {
            window.clearInterval(interval);
            setUploadProgress(100);
            setUploading(false);
            setPreviewUrl(result);
            setFileMeta({
              name: file.name,
              type: file.type || "image/png",
              sizeKb: Math.max(1, Math.round(file.size / 1024)),
            });
            pushToast({
              title: "Meme preview ready",
              description: `${file.name} loaded for Question ${parsedSlot}.`,
              tone: "gold",
            });
          } else {
            setUploadProgress(pct);
          }
        }, 90);
      };
      reader.onerror = () => {
        setUploading(false);
        setUploadError("Unable to read the selected image file.");
      };
      reader.readAsDataURL(file);
    },
    [round.maxFileSizeMb, pushToast, parsedSlot]
  );

  if (!hydrated || !currentTeam) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="crystal-panel rounded-2xl px-8 py-6 text-center">
          <Sparkles className="mx-auto mb-2 h-6 w-6 animate-pulse text-gold-400" />
          <p className="font-display text-xs uppercase tracking-[0.26em] text-gold-200">
            Loading Question Studio...
          </p>
        </div>
      </div>
    );
  }

  const team = currentTeam;
  const teamCodeDisplay = team.teamCode ?? team.id;

  const isLocked = team.roundProgress[validRoundId] === "locked" && !existingSub;
  const deadlineMs = round.deadlineIso ? new Date(round.deadlineIso).getTime() : NaN;
  const isPastDeadline = !Number.isNaN(deadlineMs) && Date.now() > deadlineMs;
  const isClosed = !round.enabled || round.status !== "open" || isPastDeadline;

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !isClosed) processFile(file);
  };

  const handleOpenConfirm = () => {
    setUploadError(null);
    if (!activeQuestion) {
      setUploadError("This question is not currently published.");
      return;
    }
    if (isClosed) {
      setUploadError(
        isPastDeadline
          ? `Round ${validRoundId} submission deadline has passed.`
          : `Round ${validRoundId} is currently closed.`
      );
      return;
    }
    if (!previewUrl || !fileMeta) {
      setUploadError("Please upload your meme image before submitting.");
      return;
    }
    if (!selectedFile && !existingSub) {
      setUploadError("Please select an image file to upload.");
      return;
    }
    if (!title.trim()) {
      setUploadError("Please give your meme a title.");
      return;
    }
    setConfirmOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (!previewUrl || !fileMeta || !activeQuestion || submittingFinal) return;
    setSubmittingFinal(true);
    setUploadError(null);
    const res = await submitMemeWithStorageAsync({
      teamId: team.id,
      roundId: validRoundId,
      questionId: activeQuestion.id,
      questionSlot: activeQuestion.slotNumber,
      title,
      caption,
      file: selectedFile,
      previewDataUrl: previewUrl,
      fileName: fileMeta.name,
      fileType: fileMeta.type,
      fileSizeKb: fileMeta.sizeKb,
    });
    setSubmittingFinal(false);
    if (!res.ok) {
      setUploadError(res.error ?? "Submission failed.");
      pushToast({ title: "Submission failed", description: res.error, tone: "alert" });
      return;
    }
    if (res.compression) {
      const origKb = Math.max(1, Math.round(res.compression.originalBytes / 1024));
      const nextKb = Math.max(1, Math.round(res.compression.compressedBytes / 1024));
      setCompressionNote(
        `Optimized ${origKb} KB → ${nextKb} KB (${res.compression.mimeType.replace("image/", "").toUpperCase()})`
      );
    }
    setSubmittedCelebration(true);
    pushToast({
      title: `Round ${validRoundId} · Question ${activeQuestion.slotNumber} Submitted`,
      description: `“${title.trim()}” saved securely for this question.`,
      tone: "gold",
    });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip pb-20">
      <CrystalBackdrop
        enabled={state.settings.particlesEnabled}
        reducedMotion={state.settings.reducedMotion}
        variant="dashboard"
      />

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-gold-500/18 bg-charcoal-900/74 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href={`/rounds/${validRoundId}`}
              className="crystal-btn-glass h-10 px-4 text-xs uppercase tracking-[0.16em]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Round {validRoundId} Questions</span>
            </Link>
            <div className="hidden sm:block">
              <BrandMark size="sm" showSubtitle={false} />
            </div>
          </div>

          <CountdownTimer
            roundId={validRoundId}
            roundTitle={round.title}
            remainingSeconds={remaining}
            durationSeconds={timer.durationSeconds}
            status={timer.status}
            compact
          />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Guard: Round Locked */}
        {isLocked ? (
          <div className="crystal-panel-strong rounded-[2rem] p-10 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-gold-500/40 bg-purple-900/55 text-gold-300">
              <Lock className="h-9 w-9" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-gold-200">
              This Round Is Currently Locked
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-purple-200">
              Complete Round {validRoundId - 1} and wait for the administration panel to shortlist
              your team before accessing {round.title}.
            </p>
            <Link
              href="/dashboard"
              className="crystal-btn-gold mt-7 h-11 px-7 text-xs uppercase tracking-[0.2em]"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : !activeQuestion ? (
          <div className="crystal-panel-strong rounded-[2rem] p-10 text-center">
            <Sparkles className="mx-auto mb-4 h-10 w-10 text-gold-400/80" />
            <h1 className="font-display text-2xl font-semibold text-gold-200">
              Question Not Available
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-purple-200">
              Questions will be announced by the admin. Return to Round {validRoundId} to view all
              available questions.
            </p>
            <Link
              href={`/rounds/${validRoundId}`}
              className="crystal-btn-gold mt-7 h-11 px-7 text-xs uppercase tracking-[0.2em]"
            >
              Back to Round {validRoundId}
            </Link>
          </div>
        ) : (
          <>
            {/* Question Header Card */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="crystal-panel-strong crystal-refract mb-8 rounded-[2rem] p-6 sm:p-8"
            >
              <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-start">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/45 bg-gold-500/14 px-3 py-1 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-200">
                      <FileText className="h-3.5 w-3.5 text-gold-300" />
                      <span>
                        Round {validRoundId} · Question {activeQuestion.slotNumber} of {maxSlots}
                      </span>
                    </span>
                    <StatusBadge
                      variant={existingSub ? "submitted" : "pending"}
                      label={existingSub ? "Submitted" : "Not Submitted"}
                    />
                    {isClosed && (
                      <StatusBadge
                        variant="closed"
                        label={isPastDeadline ? "Deadline Passed" : "Closed"}
                      />
                    )}
                  </div>
                  <h1 className="font-serif text-2xl font-semibold leading-snug text-gold-100 sm:text-3xl">
                    {activeQuestion.promptText}
                  </h1>
                </div>

                <div className="crystal-panel shrink-0 rounded-2xl px-5 py-3 text-xs">
                  <span className="block text-[10px] uppercase tracking-[0.18em] text-purple-300">
                    Team
                  </span>
                  <span className="font-semibold text-gold-200">
                    {team.name} ({teamCodeDisplay})
                  </span>
                  <span className="mt-2 block text-[10px] uppercase tracking-[0.18em] text-purple-300">
                    Deadline
                  </span>
                  <span className="font-medium text-purple-100">
                    {round.deadlineIso ? formatDateTime(round.deadlineIso) : "To be announced"}
                  </span>
                </div>
              </div>
            </motion.section>

            <AnimatePresence mode="wait">
              {submittedCelebration ? (
                <motion.div
                  key="celebration"
                  initial={{ opacity: 0, scale: 0.92, filter: "blur(8px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0 }}
                  className="crystal-panel-strong crystal-refract relative overflow-hidden rounded-[2rem] p-8 text-center sm:p-14"
                >
                  <motion.div
                    initial={{ scale: 0.3, rotate: -30 }}
                    animate={{ scale: [0.8, 1.18, 1], rotate: 0 }}
                    transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-gold-300 bg-gradient-to-br from-gold-400/35 to-purple-700/40 text-gold-200 shadow-[0_0_70px_rgba(243,191,76,0.58)]"
                  >
                    <CheckCircle2 className="h-12 w-12" />
                  </motion.div>
                  <h2 className="font-display text-3xl font-semibold tracking-[0.1em] gold-gradient-text">
                    Meme Submitted for Question {activeQuestion.slotNumber}
                  </h2>
                  <p className="mx-auto mt-3 max-w-lg font-serif text-xl italic text-purple-100">
                    “{title}” has been linked exclusively to Round {validRoundId}, Question{" "}
                    {activeQuestion.slotNumber}.
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.2em] text-purple-300">
                    Saved securely in private event storage
                    {compressionNote ? ` · ${compressionNote}` : ""}
                  </p>
                  {previewUrl && (
                    <div className="mx-auto mt-7 max-w-md overflow-hidden rounded-2xl border border-gold-500/45 shadow-2xl">
                      <img src={previewUrl} alt={title} className="w-full object-cover" />
                    </div>
                  )}
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => setSubmittedCelebration(false)}
                        className="crystal-btn-glass h-11 px-6 text-xs uppercase tracking-[0.18em]"
                      >
                        Edit Meme
                      </button>
                    )}
                    <Link
                      href={`/rounds/${validRoundId}`}
                      className="crystal-btn-glass h-11 px-6 text-xs uppercase tracking-[0.18em]"
                    >
                      All Round {validRoundId} Questions
                    </Link>
                    {nextPendingQuestion && (
                      <Link
                        href={`/rounds/${validRoundId}/questions/${nextPendingQuestion.slotNumber}`}
                        className="crystal-btn-gold h-11 px-8 text-xs uppercase tracking-[0.2em]"
                      >
                        <span>Next: Question {nextPendingQuestion.slotNumber}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="studio"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-1 gap-7 lg:grid-cols-12"
                >
                  {/* Left: Drag-and-Drop Meme Upload & Preview */}
                  <div className="space-y-5 lg:col-span-7">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!isClosed) setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={onDrop}
                      className={cn(
                        "crystal-panel-strong crystal-refract relative overflow-hidden rounded-[2rem] border-2 border-dashed p-5 transition-all duration-300 sm:p-7",
                        dragActive
                          ? "border-gold-300 bg-purple-700/35 shadow-[0_0_50px_-10px_rgba(243,191,76,0.55)]"
                          : "border-gold-500/35"
                      )}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) processFile(f);
                        }}
                      />

                      {previewUrl ? (
                        <div className="relative z-10">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                              Meme Preview · Question {activeQuestion.slotNumber}
                            </span>
                            {!isClosed && (
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="crystal-btn-glass h-8 rounded-lg px-3 text-[11px] uppercase tracking-[0.14em]"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>Replace Image</span>
                              </button>
                            )}
                          </div>
                          <div className="overflow-hidden rounded-2xl border border-gold-500/40 bg-charcoal-950/75 shadow-[0_24px_50px_-18px_rgba(22,20,25,0.9)]">
                            <img
                              src={previewUrl}
                              alt={title || `Question ${activeQuestion.slotNumber} meme preview`}
                              className="max-h-[440px] w-full object-contain"
                            />
                          </div>
                          {fileMeta && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-300">
                              <span className="truncate font-medium text-purple-200">
                                {fileMeta.name}
                              </span>
                              <span>
                                {fileMeta.type.replace("image/", "").toUpperCase()} ·{" "}
                                {fileMeta.sizeKb} KB
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isClosed}
                          onClick={() => fileInputRef.current?.click()}
                          className="relative z-10 flex w-full flex-col items-center justify-center rounded-2xl py-16 text-center transition-transform hover:scale-[1.01] disabled:opacity-60"
                        >
                          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-gold-500/45 bg-purple-900/55 text-gold-300 shadow-[0_0_32px_-8px_rgba(243,191,76,0.45)]">
                            {uploading ? (
                              <UploadCloud className="h-9 w-9 animate-pulse" />
                            ) : (
                              <ImagePlus className="h-9 w-9" />
                            )}
                          </div>
                          <p className="font-serif text-2xl font-semibold text-gold-200">
                            Upload Meme {activeQuestion.slotNumber} here
                          </p>
                          <p className="mt-2 max-w-sm text-xs text-purple-200/85">
                            Accepted formats: JPG, JPEG, PNG, WEBP (max {round.maxFileSizeMb} MB).
                          </p>
                          <span className="crystal-btn-glass mt-6 px-6 py-2.5 text-xs uppercase tracking-[0.18em] text-gold-200">
                            Select Image File
                          </span>
                        </button>
                      )}

                      {uploading && (
                        <div className="relative z-10 mt-5">
                          <div className="mb-1.5 flex justify-between text-[11px] uppercase tracking-[0.18em] text-gold-300">
                            <span>Preparing Image...</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-charcoal-950/75">
                            <motion.div
                              className="h-full bg-gradient-to-r from-purple-400 via-gold-500 to-gold-200"
                              animate={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {uploadError && (
                        <div className="relative z-10 mt-4 rounded-xl border border-dashed border-gold-500/70 bg-purple-900/50 px-4 py-2.5 text-xs text-gold-200">
                          {uploadError}
                        </div>
                      )}
                    </div>

                    {/* Instructions */}
                    <div className="crystal-panel rounded-3xl p-6">
                      <div className="mb-3 flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">
                        <ScrollText className="h-4 w-4" />
                        <span>Competition Instructions</span>
                      </div>
                      <p className="text-sm leading-relaxed text-purple-200/90">
                        {round.instructions}
                      </p>
                    </div>
                  </div>

                  {/* Right: Entry Details & Submit */}
                  <div className="lg:col-span-5">
                    <div className="crystal-panel-strong sticky top-24 rounded-[2rem] p-6 sm:p-7">
                      <h2 className="font-serif text-2xl font-semibold gold-static-text">
                        Meme {activeQuestion.slotNumber} Details
                      </h2>
                      <p className="mt-1 text-xs text-purple-300">
                        Linked strictly to Round {validRoundId} · Question{" "}
                        {activeQuestion.slotNumber}.
                      </p>

                      <div className="mt-6 space-y-5">
                        <FloatingLabelInput
                          label="Meme Title"
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            setUploadError(null);
                          }}
                        />

                        <div>
                          <label className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-400">
                            Optional Caption / Context
                          </label>
                          <textarea
                            rows={4}
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            placeholder="Add an optional witty note for the jury..."
                            className="crystal-input resize-none px-4 py-3 text-sm"
                          />
                        </div>

                        <div className="rounded-2xl border border-gold-500/18 bg-charcoal-950/45 p-4 text-xs">
                          <p className="mb-2 font-display text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">
                            Submitting Trio
                          </p>
                          <p className="font-medium text-purple-100">{team.name}</p>
                          <p className="mt-0.5 text-purple-300">
                            {team.leaderName}, {team.member2Name}, {team.member3Name}
                          </p>
                          <p className="mt-1 text-purple-300/80">{team.college}</p>
                        </div>

                        <button
                          type="button"
                          disabled={isClosed || submittingFinal}
                          onClick={handleOpenConfirm}
                          className="crystal-btn-gold h-12 w-full text-xs uppercase tracking-[0.22em]"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {submittingFinal
                              ? "Compressing & Uploading..."
                              : isPastDeadline
                              ? "Deadline Passed"
                              : isClosed
                              ? "Round Closed by Admin"
                              : existingSub
                              ? "Update Meme"
                              : "Submit Meme"}
                          </span>
                        </button>

                        {existingSub && (
                          <p className="text-center text-[11px] text-purple-300">
                            Last submitted {formatDateTime(existingSub.submittedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </main>

      <ConfirmCrystalModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleFinalSubmit}
        title={`Confirm Question ${activeQuestion?.slotNumber ?? ""} Submission`}
        description={`You are submitting “${title.trim()}” for Round ${validRoundId}, Question ${
          activeQuestion?.slotNumber ?? ""
        } on behalf of ${team.name} (${teamCodeDisplay}). Other questions are not affected.`}
        confirmLabel="Confirm & Submit"
      />
    </div>
  );
}
