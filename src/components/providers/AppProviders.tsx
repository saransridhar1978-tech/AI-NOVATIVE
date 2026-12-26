"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { ToastStack } from "@/components/ui/ToastStack";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <DemoStoreProvider>
        {children}
        <ToastStack />
      </DemoStoreProvider>
    </MotionConfig>
  );
}
