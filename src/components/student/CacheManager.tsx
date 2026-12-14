"use client";

import { useEffect } from "react";
import { purgeExpiredCache } from "@/lib/offline/cache";

export default function CacheManager() {
  useEffect(() => {
    void (async () => {
      try {
        await purgeExpiredCache();
      } catch {
        /* ignore */
      }
    })();
  }, []);
  return null;
}
