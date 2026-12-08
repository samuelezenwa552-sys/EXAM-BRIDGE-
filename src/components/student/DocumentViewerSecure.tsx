"use client";

/**
 * In-app document viewer (PPT / Word / Excel).
 * - Card shows OPEN only (never "Download")
 * - Never assigns window.location / <a href> to the file URL (that forces phone download)
 * - Embeds Microsoft Office Online when format can be detected
 * - ↓ inside viewer = IndexedDB only (Exam Bridge Downloads)
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { getMaterialSignedUrl } from "@/lib/actions/student/materials";
import { getFile, putFile } from "@/lib/offline/cache";
import { useToast } from "@/components/ui/Toast";

type Material = {
  id: string;
  title: string;
  source?: string | null;
  cover_url?: string | null;
};

function fileHint(title: string, source?: string | null): string {
  return `${title || ""} ${source || ""}`.toLowerCase();
}

function kindFrom(title: string, source?: string | null): string {
  const t = fileHint(title, source);
  if (t.includes(".pptx") || t.includes(".ppt")) return "PowerPoint";
  if (t.includes(".docx") || t.includes(".doc")) return "Word";
  if (t.includes(".xlsx") || t.includes(".xls") || t.includes(".csv"))
    return "Spreadsheet";
  return "Document";
}

function supportsOfficeEmbed(title: string, source?: string | null): boolean {
  const t = fileHint(title, source);
  return (
    t.includes(".pptx") ||
    t.includes(".ppt") ||
    t.includes(".docx") ||
    t.includes(".doc") ||
    t.includes(".xlsx") ||
    t.includes(".xls")
  );
}

function officeEmbedSrc(signedUrl: string): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
    signedUrl
  )}`;
}

export default function DocumentViewerSecure({
  material,
  subjectTitle,
  topicTitle,
}: {
  material: Material;
  subjectTitle?: string;
  topicTitle?: string;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [cached, setCached] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const kind = kindFrom(material.title, material.source);
  const canEmbed = supportsOfficeEmbed(material.title, material.source);
  const cacheKey = useMemo(() => `material:${material.id}`, [material.id]);

  useEffect(() => {
    void getFile(cacheKey).then((r) => setCached(Boolean(r)));
  }, [cacheKey]);

  const close = useCallback(() => {
    setOpen(false);
    setSignedUrl(null);
    setIframeLoading(true);
    document.body.style.overflow = "";
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPop = () => close();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (window.history.state?.ebDocFs) window.history.back();
        else close();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "p")) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close]);

  async function openViewer() {
    setLoading(true);
    try {
      const res = await getMaterialSignedUrl(material.id);
      if ("error" in res) {
        showToast(res.error, "error");
        return;
      }
      // CRITICAL: never window.open / location.href the signed URL — browsers download .pptx
      setSignedUrl(res.url);
      setOpen(true);
      setIframeLoading(true);
      window.history.pushState({ ebDocFs: true }, "");
      setControlsVisible(true);
    } catch {
      showToast("Could not open document", "error");
    } finally {
      setLoading(false);
    }
  }

  async function saveOffline() {
    if (downloading || cached || !signedUrl) return;
    setDownloading(true);
    try {
      const response = await fetch(signedUrl);
      if (!response.ok) throw new Error("fetch failed");
      const blob = await response.blob();
      await putFile(cacheKey, blob, {
        materialId: material.id,
        type: "document",
        title: material.title,
        size: blob.size,
        downloadedAt: Date.now(),
        subscriptionExpiresAt: null,
        subjectTitle,
        topicTitle,
        coverUrl: material.cover_url || null,
      });
      setCached(true);
      showToast("Saved to app downloads", "success");
    } catch {
      showToast("Could not save offline", "error");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="space-y-3 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* OPEN ONLY — no Download on the card */}
      <button
        type="button"
        onClick={() => void openViewer()}
        disabled={loading}
        className="w-full text-left rounded-2xl overflow-hidden border border-border bg-surface shadow-sm active:scale-[0.99] transition"
      >
        <div className="relative w-full aspect-[4/3] bg-gradient-to-br from-primary-light via-cream to-accent-light flex items-center justify-center">
          <span className="h-16 w-16 rounded-2xl bg-primary text-white flex items-center justify-center font-heading font-bold text-sm">
            {kind === "PowerPoint"
              ? "PPT"
              : kind === "Word"
                ? "DOC"
                : kind === "Spreadsheet"
                  ? "XLS"
                  : "DOC"}
          </span>
          <div className="absolute inset-0 flex items-end justify-center pb-3">
            <span className="text-xs text-white/90 bg-black/45 px-2 py-1 rounded-full">
              {loading ? "Opening…" : "Tap to open"}
            </span>
          </div>
        </div>
        <div className="px-3 py-2.5">
          <p className="text-sm font-semibold text-text-primary truncate">
            {material.title}
          </p>
          <p className="text-xs text-text-muted">
            Open in Exam Bridge · {kind}
          </p>
        </div>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-black"
          role="dialog"
          aria-modal="true"
          aria-label={material.title}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => setControlsVisible((v) => !v)}
        >
          <div
            className={`absolute right-3 z-30 flex gap-2 transition-opacity ${
              controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
            style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
            onClick={(e) => e.stopPropagation()}
          >
            {canEmbed && signedUrl && (
              <button
                type="button"
                className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 text-white text-lg flex items-center justify-center disabled:opacity-50"
                disabled={downloading || cached}
                onClick={() => void saveOffline()}
                aria-label="Save offline in app"
                title={cached ? "Saved in app" : "Save offline in app"}
              >
                {downloading ? "…" : cached ? "✓" : "↓"}
              </button>
            )}
            <button
              type="button"
              aria-label="Close"
              className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 text-white text-xl flex items-center justify-center"
              onClick={() => {
                if (window.history.state?.ebDocFs) window.history.back();
                else close();
              }}
            >
              ×
            </button>
          </div>

          <div
            className="absolute left-3 z-20 max-w-[60%] pointer-events-none"
            style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
          >
            <p className="text-white text-sm font-semibold truncate drop-shadow">
              {material.title}
            </p>
          </div>

          <div className="flex-1 min-h-0 w-full relative bg-neutral-950">
            {signedUrl && canEmbed ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-neutral-950">
                    <div className="h-8 w-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <p className="text-white/80 text-sm">Loading {kind}…</p>
                  </div>
                )}
                <iframe
                  title={material.title}
                  src={officeEmbedSrc(signedUrl)}
                  className="absolute inset-0 w-full h-full border-0"
                  allowFullScreen
                  onLoad={() => setIframeLoading(false)}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                  referrerPolicy="no-referrer"
                />
              </>
            ) : signedUrl ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="text-white font-heading font-semibold">
                  Cannot preview this file type in the app
                </p>
                <p className="text-white/70 text-sm max-w-sm">
                  This file is not opened as a phone download. Ask the admin to
                  upload a PDF version for in-app reading.
                </p>
                <button
                  type="button"
                  className="mt-2 min-h-[44px] px-4 rounded-full bg-white/20 text-white text-sm"
                  onClick={() => {
                    if (window.history.state?.ebDocFs) window.history.back();
                    else close();
                  }}
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-white/80 text-sm">Loading…</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
