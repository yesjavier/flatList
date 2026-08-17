"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/push";

/**
 * Registers the service worker on load. Registration alone shows no prompt and
 * asks for nothing — it just means the worker is in place by the time someone
 * actually opts into notifications, so that flow is one tap rather than two.
 */
export function ServiceWorkerSetup() {
  useEffect(() => {
    registerServiceWorker().catch(() => {
      // Unsupported browser, or served without TLS. Nothing to do: every
      // feature that uses push degrades to the in-app banner.
    });
  }, []);

  return null;
}
