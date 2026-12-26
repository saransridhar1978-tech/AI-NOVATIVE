"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface CrystalTiltCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  disabled?: boolean;
  onClick?: () => void;
}

export function CrystalTiltCard({
  children,
  className,
  intensity = 7,
  disabled = false,
  onClick,
}: CrystalTiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState("perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)");
  const [glare, setGlare] = useState({ x: 50, y: 50, active: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return;
    if (typeof document !== "undefined" && document.documentElement.dataset.reducedMotion === "true") {
      return;
    }
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * intensity * 2;
    const rotateX = (0.5 - py) * intensity * 2;
    setTransform(
      `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(8px)`
    );
    setGlare({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    setTransform("perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)");
    setGlare((g) => ({ ...g, active: false }));
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onClick={onClick}
      className={cn(
        "relative will-change-transform transition-[transform,box-shadow] duration-300 ease-out",
        onClick && "cursor-pointer",
        className
      )}
      style={{ transform }}
    >
      {/* Dynamic mouse-following gold specular refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: glare.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${glare.x}% ${glare.y}%, rgba(243, 191, 76, 0.16), rgba(107, 88, 124, 0.08) 42%, transparent 72%)`,
        }}
      />
      {children}
    </div>
  );
}
