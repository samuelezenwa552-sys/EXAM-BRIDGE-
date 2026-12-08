"use client";

/**
 * In-app Office / document viewer (PPT, Word, Excel).
 * - NEVER triggers system downloads (no <a download>, no window.open to file).
 * - Online: Microsoft Office Online embed (slide arrows / swipe work inside iframe).
 * - "Save offline" stores blob in IndexedDB only (Exam Bridge Downloads page).
 * - Full-screen overlay; phone back / Escape closes.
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

function kindFromTitle(title: string): string {
  const t = title.toLowerCase();
  if (t.endsWith(".pptx") || t.endsWith(".ppt")) return "PowerPoint";
  if (t.endsWith(".docx") || t.endsWith(".doc")) return "Word";
  if (t.endsWith(".xlsx") || t.endsWith(".xls") || t.endsWith(".csv"))
    return "Spreadsheet";
  return "Document";
}

function supportsOfficeEmbed(title: string): boolean {
  const t = title.toLowerCase();
  return (
    t.endsWith(".pptx") ||
    t.endsWith(".ppt") ||
    t.endsWith(".docx") ||
    t.endsWith(".doc") ||
    t.endsWith(".xlsx") ||
    t.endsWith(".xls")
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
  const kind = kindFromTitle(material.title);
  const canEmbed = supportsOfficeEmbed(material.title);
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
      // Discourage browser save / print of the outer page while viewer is open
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
      showToast("Saved in app Downloads (not phone storage)", "success");
    } catch {
      showToast("Could not save offline copy", "error");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      {/* Preview card — opens in-app only */}
      <button
        type="button"
        onClick={() => void openViewer()}
        disabled={loading}
        className="w-full text-left rounded-2xl border border-border overflow-hidden bg-gradient-to-br from-primary-light via-cream to-accent-light shadow-soft active:scale-[0.99] transition"
      >
        <div className="flex items-center gap-3 p-4">
          <div className="h-14 w-14 shrink-0 rounded-xl bg-primary text-white flex items-center justify-center font-heading font-bold text-xs">
            {kind === "PowerPoint"
              ? "PPT"
              : kind === "Word"
                ? "DOC"
                : kind === "Spreadsheet"
                  ? "XLS"
                  : "DOC"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-heading font-semibold text-text-primary truncate">
              {material.title}
            </p>
            <p className="text-xs text-text-secondary mt-0.5">
              {loading
                ? "Opening…"
                : "Opens inside Exam Bridge · No phone download"}
            </p>
          </div>
          <span className="text-primary text-sm font-semibold shrink-0">
            Open
          </span>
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
          {/* Top bar */}
          <div
            className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 bg-gradient-to-b from-black/85 to-transparent transition-opacity ${
              controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0 flex-1">
              <p className="text-white font-heading font-semibold text-sm truncate">
                {material.title}
              </p>
              <p className="text-white/60 text-[11px]">
                {kind} · In-app only · Rotate for landscape
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {canEmbed && signedUrl && (
                <button
                  type="button"
                  className="h-9 px-3 rounded-full bg-white/15 text-white text-xs font-medium disabled:opacity-50"
                  disabled={downloading || cached}
                  onClick={() => void saveOffline()}
                >
                  {downloading ? "…" : cached ? "Saved" : "Save offline"}
                </button>
              )}
              <button
                type="button"
                aria-label="Close"
                className="h-10 w-10 rounded-full bg-white/20 text-white text-xl leading-none"
                onClick={() => {
                  if (window.history.state?.ebDocFs) window.history.back();
                  else close();
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* Viewer */}
          <div className="flex-1 min-h-0 w-full relative bg-neutral-950">
            {signedUrl && canEmbed ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-neutral-950">
                    <div className="h-8 w-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <p className="text-white/80 text-sm">Loading {kind}…</p>
                    <p className="text-white/50 text-xs px-6 text-center">
                      Use arrows inside the slides · Rotate phone for full view
                    </p>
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
                  Preview not available for this format
                </p>
                <p className="text-white/70 text-sm max-w-sm">
                  Upload a PDF version of this file for the same in-app reader
                  used for notes (works offline too).
                </p>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-white/80 text-sm">Loading…</p>
              </div>
            )}
          </div>

          <div
            className={`absolute bottom-0 inset-x-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 bg-gradient-to-t from-black/80 to-transparent transition-opacity ${
              controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-center text-white/75 text-xs">
              Swipe or use arrows in the slides · Rotate phone · Tap for controls
              · × closes · No save to phone gallery
            </p>
          </div>
        </div>
      )}
    </>
  );
}
