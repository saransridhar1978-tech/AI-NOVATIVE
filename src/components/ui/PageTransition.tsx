"use client";

import React from "react";
import { motion } from "framer-motion";

export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      {/* Subtle gold refraction sweep upon entering a page */}
      <motion.div
        aria-hidden="true"
        initial={{ x: "-110%", opacity: 0 }}
        animate={{ x: "140%", opacity: [0, 0.35, 0] }}
        transition={{ duration: 0.9, ease: "easeOut" }}
        className="pointer-events-none fixed inset-y-0 left-0 z-40 w-1/2 -skew-x-12"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(243,191,76,0.1) 48%, rgba(254,246,228,0.14) 52%, transparent 100%)",
        }}
      />
      {children}
    </motion.div>
  );
}
