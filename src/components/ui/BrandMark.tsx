"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function BrandMark({ size = "md", showSubtitle = true, className }: BrandMarkProps) {
  const iconSize = size === "sm" ? 28 : size === "lg" ? 44 : 34;
  const wordSize =
    size === "sm" ? "text-base tracking-[0.28em]" : size === "lg" ? "text-3xl tracking-[0.34em]" : "text-lg tracking-[0.3em]";

  return (
    <div className={cn("inline-flex items-center gap-3 select-none", className)}>
      <div
        className="relative flex items-center justify-center rounded-xl border border-gold-500/45 bg-purple-900/50 shadow-[0_0_24px_-8px_rgba(243,191,76,0.6)]"
        style={{ width: iconSize + 10, height: iconSize + 10 }}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <defs>
          <linearGradient id="ainovativeFacet" x1="0" y1="0" x2="40" y2="40">
            <stop offset="0%" stopColor="#fef6e4" />
            <stop offset="48%" stopColor="#f3bf4c" />
            <stop offset="100%" stopColor="#987121" />
          </linearGradient>
        </defs>
        <polygon
          points="20,3 34,15 20,37 6,15"
          fill="rgba(107,88,124,0.42)"
          stroke="url(#ainovativeFacet)"
          strokeWidth="1.6"
        />
        <polygon
          points="20,3 28,15 20,23 12,15"
          fill="rgba(243,191,76,0.3)"
        />
        <line x1="6" y1="15" x2="34" y2="15" stroke="#fcebc4" strokeOpacity="0.65" strokeWidth="1.1" />
        <line x1="20" y1="3" x2="20" y2="37" stroke="#f3bf4c" strokeOpacity="0.48" strokeWidth="1" />
      </svg>
    </div>
    <div className="flex flex-col leading-none">
      <span className={cn("font-display font-semibold gold-static-text", wordSize)}>
        AI NOVATIVE
      </span>
      {showSubtitle && (
        <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.28em] text-purple-300">
          Meme Maker
        </span>
      )}
    </div>
    </div>
  );
}
