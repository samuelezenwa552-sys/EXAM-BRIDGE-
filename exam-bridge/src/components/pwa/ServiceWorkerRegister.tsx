"use client";

import { useEffect, useState } from "react";

/**
 * Registers SW in production and offers a non-looping refresh when a new
 * worker is waiting (after Vercel deploy). Does not clear IndexedDB downloads.
 */
export default function ServiceWorkerRegister() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let reg: ServiceWorkerRegistration | null = null;

    void navigator.serviceWorker
      .register("/sw.js")
      .then((r) => {
        reg = r;
        if (r.waiting) setUpdateReady(true);
        r.addEventListener("updatefound", () => {
          const nw = r.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              setUpdateReady(true);
            }
          });
        });
      })
      .catch(() => {
        /* ignore */
      });

    const onControllerChange = () => {
      // One reload after SKIP_WAITING — avoid loops by removing listener pattern
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div className="fixed bottom-20 left-1/2 z-[80] w-[min(92vw,24rem)] -translate-x-1/2 rounded-2xl border border-border bg-surface p-3 shadow-elevated">
      <p className="text-sm text-text-primary font-medium">
        A new version of Exam Bridge is available.
      </p>
      <p className="text-xs text-text-muted mt-0.5">
        Offline downloads stay on this device. Tap refresh to load the update.
      </p>
      <button
        type="button"
        className="mt-2 w-full min-h-[40px] rounded-lg bg-primary text-white text-sm font-semibold"
        onClick={() => {
          void navigator.serviceWorker.getRegistration().then((r) => {
            r?.waiting?.postMessage({ type: "SKIP_WAITING" });
          });
        }}
      >
        Refresh app
      </button>
    </div>
  );
}
