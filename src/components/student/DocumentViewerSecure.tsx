"use client";

/**
 * In-app PPT / Word / Excel viewer.
 * - Open only on the card (no system download)
 * - Full-screen, clear rendering via Office Online (primary) or Google Docs viewer (fallback)
 * - Always-visible navigation chrome + rotate / fullscreen
 * - Landscape orientation when supported
 * - ↓ saves to in-app Downloads only (IndexedDB)
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

/** Microsoft Office Online embed — large clear view */
function officeEmbedSrc(signedUrl: string): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
    signedUrl
  )}`;
}

/** Google Docs viewer — often sharper on mobile when Office letterboxes */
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
  const shellRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [open, setOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [cached, setCached] = useState(false);
  const [engine, setEngine] = useState<ViewerEngine>("office");
  const [isFs, setIsFs] = useState(false);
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
    setIsFs(false);
    setLandscape(false);
    document.body.style.overflow = "";
    try {
      const orient = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orient?.unlock?.();
    } catch {
      /* ignore */
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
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
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      document.body.style.overflow = "";
    };
  }, [open, close]);

  async function tryLandscape(lock: boolean) {
    try {
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      if (lock && orient?.lock) {
        await orient.lock("landscape");
        setLandscape(true);
      } else if (!lock && orient?.unlock) {
        orient.unlock();
        setLandscape(false);
      } else {
        setLandscape(lock);
      }
    } catch {
      setLandscape(lock);
    }
  }

  async function toggleFullscreen() {
    const el = shellRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFs(true);
        await tryLandscape(true);
      } else {
        await document.exitFullscreen();
        setIsFs(false);
        await tryLandscape(false);
      }
    } catch {
      /* iOS may block fullscreen; still try landscape CSS */
      setIsFs((v) => !v);
      await tryLandscape(!landscape);
    }
  }

  async function openViewer() {
    setLoading(true);
    try {
      const res = await getMaterialSignedUrl(material.id);
      if ("error" in res) {
        showToast(res.error, "error");
        return;
      }
      // Never navigate the top window to the file URL (that downloads on phone).
      setSignedUrl(res.url);
      setEngine("office");
      setOpen(true);
      setIframeLoading(true);
      window.history.pushState({ ebDocFs: true }, "");
      // Auto enter fullscreen + landscape when possible
      setTimeout(() => {
        void toggleFullscreen();
      }, 300);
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

  function switchEngine(next: ViewerEngine) {
    if (!signedUrl || next === engine) return;
    setEngine(next);
    setIframeLoading(true);
  }

  const embedSrc =
    signedUrl && canEmbed
      ? engine === "office"
        ? officeEmbedSrc(signedUrl)
        : googleEmbedSrc(signedUrl)
      : null;

  // Large bottom controls always visible
  const controlBtn =
    "min-w-[48px] min-h-[48px] rounded-xl bg-white/15 text-white text-base font-semibold flex items-center justify-center active:bg-white/25";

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
          <p className="text-xs text-text-muted">
            Open fullscreen · {kind}
          </p>
        </div>
      </button>

      {open && (
        <div
          ref={shellRef}
          className="fixed inset-0 z-[100] flex flex-col bg-black"
          style={{
            width: "100vw",
            height: "100dvh",
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
          role="dialog"
          aria-modal="true"
          aria-label={material.title}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* Top title strip — compact */}
          <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-black border-b border-white/10">
            <p className="flex-1 min-w-0 text-white text-sm font-semibold truncate">
              {material.title}
            </p>
            <button
              type="button"
              className={controlBtn}
              disabled={downloading || cached || !signedUrl}
              onClick={() => void saveOffline()}
              aria-label="Save offline in app"
              title={cached ? "Saved in app" : "Save offline in app"}
            >
              {downloading ? "…" : cached ? "✓" : "↓"}
            </button>
            <button
              type="button"
              className={controlBtn}
              onClick={() => {
                if (window.history.state?.ebDocFs) window.history.back();
                else close();
              }}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          {/* Viewer fills ALL remaining space — reduces letterbox / blur from small iframe */}
          <div className="relative flex-1 min-h-0 w-full bg-white">
            {embedSrc ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-neutral-900">
                    <div className="h-8 w-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <p className="text-white/80 text-sm">
                      Loading clear {kind} view…
                    </p>
                  </div>
                )}
                <iframe
                  ref={iframeRef}
                  key={engine + (signedUrl || "")}
                  title={material.title}
                  src={embedSrc}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="fullscreen; autoplay"
                  allowFullScreen
                  onLoad={() => setIframeLoading(false)}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
                  referrerPolicy="no-referrer"
                />
              </>
            ) : signedUrl ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-neutral-950">
                <p className="text-white font-heading font-semibold">
                  Cannot preview this file type in the app
                </p>
                <p className="text-white/70 text-sm max-w-sm">
                  Ask the admin to upload a PDF for the sharpest in-app reading.
                </p>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-neutral-950">
                <p className="text-white/80 text-sm">Loading…</p>
              </div>
            )}
          </div>

          {/* ALWAYS-VISIBLE bottom toolbar */}
          <div className="shrink-0 bg-black border-t border-white/15 px-2 py-2 safe-area-pb">
            <div className="flex items-center justify-between gap-1 max-w-lg mx-auto">
              {/* Engine switch for clearer rendering */}
              <div className="flex gap-1">
                <button
                  type="button"
                  className={`${controlBtn} text-xs px-2 ${
                    engine === "office" ? "ring-2 ring-secondary" : ""
                  }`}
                  onClick={() => switchEngine("office")}
                  title="Microsoft viewer"
                >
                  MS
                </button>
                <button
                  type="button"
                  className={`${controlBtn} text-xs px-2 ${
                    engine === "google" ? "ring-2 ring-secondary" : ""
                  }`}
                  onClick={() => switchEngine("google")}
                  title="Google viewer (often clearer)"
                >
                  G
                </button>
              </div>

              <p className="text-white/50 text-[10px] text-center px-1 hidden sm:block">
                Use arrows inside the slide to change pages
              </p>

              <div className="flex gap-1">
                <button
                  type="button"
                  className={controlBtn}
                  onClick={() => void tryLandscape(!landscape)}
                  aria-label="Rotate"
                  title="Rotate / landscape"
                >
                  ↻
                </button>
                <button
                  type="button"
                  className={controlBtn}
                  onClick={() => void toggleFullscreen()}
                  aria-label="Fullscreen"
                  title={isFs ? "Exit fullscreen" : "Fullscreen"}
                >
                  {isFs ? "⛶" : "⛶"}
                </button>
              </div>
            </div>
            <p className="text-center text-white/40 text-[10px] mt-1">
              Slide controls are inside the viewer · Rotate phone for landscape
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
