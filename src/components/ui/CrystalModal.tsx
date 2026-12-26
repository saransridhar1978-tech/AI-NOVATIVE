"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface CrystalModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  variant?: "modal" | "drawer";
}

export function CrystalModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-xl",
  variant = "modal",
}: CrystalModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex",
            variant === "drawer" ? "justify-end" : "items-center justify-center p-4 sm:p-6"
          )}
          role="dialog"
          aria-modal="true"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={onClose}
            className="absolute inset-0 bg-charcoal-950/75 backdrop-blur-md"
          />

          {/* Panel */}
          <motion.div
            initial={
              variant === "drawer"
                ? { x: "100%", opacity: 0.6 }
                : { opacity: 0, scale: 0.94, y: 18, filter: "blur(6px)" }
            }
            animate={
              variant === "drawer"
                ? { x: 0, opacity: 1 }
                : { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }
            }
            exit={
              variant === "drawer"
                ? { x: "100%", opacity: 0.6 }
                : { opacity: 0, scale: 0.95, y: 14, filter: "blur(6px)" }
            }
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "crystal-panel-strong relative z-10 w-full overflow-hidden",
              variant === "drawer"
                ? "h-full max-w-lg rounded-l-3xl border-r-0 flex flex-col"
                : cn("rounded-3xl max-h-[90vh] flex flex-col", maxWidthClass)
            )}
          >
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 border-b border-gold-500/20 px-6 py-5 sm:px-7">
                <div>
                  {title && (
                    <h2 className="font-serif text-2xl font-semibold tracking-wide gold-static-text sm:text-[1.7rem]">
                      {title}
                    </h2>
                  )}
                  {subtitle && <p className="mt-1 text-sm text-purple-200/90">{subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="crystal-btn-glass h-9 w-9 shrink-0 rounded-xl p-0 text-purple-200 hover:text-gold-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface ConfirmCrystalModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

export function ConfirmCrystalModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
}: ConfirmCrystalModalProps) {
  return (
    <CrystalModal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-sm leading-relaxed text-purple-200">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button type="button" onClick={onClose} className="crystal-btn-glass px-5 py-2.5 text-sm">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="crystal-btn-gold px-5 py-2.5 text-sm"
        >
          {confirmLabel}
        </button>
      </div>
    </CrystalModal>
  );
}
