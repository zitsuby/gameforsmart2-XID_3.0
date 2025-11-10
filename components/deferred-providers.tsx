"use client";

import dynamic from "next/dynamic";
import type React from "react";

// Defer non-critical providers to reduce main thread blocking
// These load after critical content, reducing initial JS execution time
const NotificationProvider = dynamic(
  () => import("@/components/notification-provider").then(mod => ({ default: mod.NotificationProvider })),
  { ssr: false }
);

const PWAInstallPrompt = dynamic(
  () => import("@/components/pwa-install-prompt").then(mod => ({ default: mod.PWAInstallPrompt })),
  { ssr: false }
);

interface DeferredProvidersProps {
  children: React.ReactNode;
}

export function DeferredProviders({ children }: DeferredProvidersProps) {
  return (
    <NotificationProvider>
      {children}
      <PWAInstallPrompt />
    </NotificationProvider>
  );
}

