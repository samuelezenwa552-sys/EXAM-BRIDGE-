"use client";

/**
 * Simple in-app PPT / Word / Excel viewer.
 * - Open in PORTRAIT first (not landscape)
 * - NO artificial zoom / supersample (that was stretching and blurring)
 * - Iframe fills the area 1:1 — clear and clean
 * - Bottom menu always visible: MS | G | Rotate | Save | Close
 * - Rotate = full-phone landscape via CSS, still no zoom
 * - Never opens the file URL in the browser (no phone download)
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

type ViewerEngine = "office" | "google";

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

function supportsEmbed(title: string, source?: string | null): boolean {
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

function googleEmbedSrc(signedUrl: string): string {
  return `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(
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
  const [engine, setEngine] = useState<ViewerEngine>("office");
  /** false = portrait (default on open); true = landscape full phone */
  const [landscape, setLandscape] = useState(false);

  const kind = kindFrom(material.title, material.source);
  const canEmbed = supportsEmbed(material.title, material.source);
  const cacheKey = useMemo(() => `material:${material.id}`, [material.id]);

  useEffect(() => {
    void getFile(cacheKey).then((r) => setCached(Boolean(r)));
  }, [cacheKey]);

  const close = useCallback(() => {
    setOpen(false);
    setSignedUrl(null);
    setIframeLoading(true);
    setLandscape(false);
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
      setSignedUrl(res.url);
      setEngine("office");
      setLandscape(false); // stay vertical first
      setOpen(true);
      setIframeLoading(true);
      window.history.pushState({ ebDocFs: true }, "");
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

  const embedSrc =
    signedUrl && canEmbed
      ? engine === "office"
        ? officeEmbedSrc(signedUrl)
        : googleEmbedSrc(signedUrl)
      : null;

  const btn =
    "min-h-[48px] min-w-[48px] px-3 rounded-xl bg-white/15 text-white text-sm font-semibold flex items-center justify-center active:bg-white/25";

  return (
    <div
      className="space-y-3 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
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
          <p className="text-xs text-text-muted">Open in app · {kind}</p>
        </div>
      </button>

      {open && (
        <div
          className="fixed z-[100] flex flex-col bg-black"
          style={
            landscape
              ? {
                  width: "100dvh",
                  height: "100dvw",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%) rotate(90deg)",
                }
              : {
                  inset: 0,
                  width: "100vw",
                  height: "100dvh",
                  top: 0,
                  left: 0,
                  paddingTop: "env(safe-area-inset-top)",
                  paddingBottom: "env(safe-area-inset-bottom)",
                }
          }
          role="dialog"
          aria-modal="true"
          aria-label={material.title}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* Title */}
          <div className="shrink-0 flex items-center gap-2 px-3 py-2 border-b border-white/10">
            <p className="flex-1 min-w-0 text-white text-sm font-semibold truncate">
              {material.title}
            </p>
          </div>

          {/* Slide area — 100% fill, NO zoom */}
          <div className="relative flex-1 min-h-0 w-full bg-white">
            {embedSrc ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white">
                    <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <p className="text-text-secondary text-sm">Loading {kind}…</p>
                  </div>
                )}
                <iframe
                  key={engine + (signedUrl || "")}
                  title={material.title}
                  src={embedSrc}
                  className="absolute inset-0 w-full h-full border-0 bg-white"
                  allow="fullscreen"
                  allowFullScreen
                  onLoad={() => setIframeLoading(false)}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
                  referrerPolicy="no-referrer"
                />
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="font-heading font-semibold text-text-primary">
                  Cannot preview this format
                </p>
                <p className="text-sm text-text-secondary max-w-sm">
                  For the clearest reading, upload a PDF of this lesson.
                </p>
              </div>
            )}
          </div>

          {/* Bottom menu — always visible, all controls */}
          <div className="shrink-0 bg-black border-t border-white/15 px-2 py-2">
            <div className="flex items-center justify-center gap-2 flex-wrap max-w-lg mx-auto">
              <button
                type="button"
                className={`${btn} ${
                  engine === "office" ? "ring-2 ring-secondary" : ""
                }`}
                onClick={() => {
                  setEngine("office");
                  setIframeLoading(true);
                }}
              >
                MS
              </button>
              <button
                type="button"
                className={`${btn} ${
                  engine === "google" ? "ring-2 ring-secondary" : ""
                }`}
                onClick={() => {
                  setEngine("google");
                  setIframeLoading(true);
                }}
              >
                G
              </button>
              <button
                type="button"
                className={`${btn} bg-primary min-w-[7rem]`}
                onClick={() => setLandscape((v) => !v)}
              >
                {landscape ? "↕ Portrait" : "↻ Rotate"}
              </button>
              <button
                type="button"
                className={btn}
                disabled={downloading || cached || !signedUrl}
                onClick={() => void saveOffline()}
                aria-label="Save offline in app"
              >
                {downloading ? "…" : cached ? "✓" : "↓"}
              </button>
              <button
                type="button"
                className={`${btn} text-xl`}
                onClick={() => {
                  if (window.history.state?.ebDocFs) window.history.back();
                  else close();
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
