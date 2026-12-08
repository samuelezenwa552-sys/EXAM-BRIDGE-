"use client";

/**
 * In-app PPT / Word / Excel viewer — mobile-first.
 *
 * Goal: fill the whole phone, stay sharp, rotate works without relying on
 * the OS orientation API (which often fails inside mobile browsers / PWA).
 *
 * Technique:
 * - Fixed full-viewport shell
 * - "Landscape mode" uses CSS rotate(90deg) so the slide area uses the
 *   phone's long edge even when the OS does not lock orientation
 * - Iframe is zoomed slightly to reduce Office Online letterboxing/blur
 * - Bold always-visible rotate + close; other chrome auto-hides
 * - MS / Google engine switch if one renders softer than the other
 * - NEVER navigates to the file URL (no phone download)
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
  // embed.aspx is designed for iframe; view.aspx is full page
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
  /** CSS landscape: rotate shell 90° so content uses full phone width as height */
  const [landscape, setLandscape] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const kind = kindFrom(material.title, material.source);
  const canEmbed = supportsEmbed(material.title, material.source);
  const cacheKey = useMemo(() => `material:${material.id}`, [material.id]);

  useEffect(() => {
    void getFile(cacheKey).then((r) => setCached(Boolean(r)));
  }, [cacheKey]);

  const bumpChrome = useCallback(() => {
    setChromeVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setChromeVisible(false), 4000);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setSignedUrl(null);
    setIframeLoading(true);
    setLandscape(false);
    document.body.style.overflow = "";
    if (hideTimer.current) clearTimeout(hideTimer.current);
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
    bumpChrome();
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
  }, [open, close, bumpChrome]);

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
      setOpen(true);
      setIframeLoading(true);
      // Default to landscape fill on open — matches how students hold slides
      setLandscape(true);
      window.history.pushState({ ebDocFs: true }, "");
      bumpChrome();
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
    bumpChrome();
  }

  const embedSrc =
    signedUrl && canEmbed
      ? engine === "office"
        ? officeEmbedSrc(signedUrl)
        : googleEmbedSrc(signedUrl)
      : null;

  /**
   * Landscape shell: physical phone stays portrait, we rotate the UI 90°.
   * Width becomes 100dvh, height becomes 100dvw → uses full screen for slides.
   */
  const shellStyle: CSSProperties = landscape
    ? {
        position: "fixed",
        zIndex: 100,
        width: "100dvh",
        height: "100dvw",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%) rotate(90deg)",
        background: "#000",
        display: "flex",
        flexDirection: "column",
      }
    : {
        position: "fixed",
        zIndex: 100,
        inset: 0,
        width: "100vw",
        height: "100dvh",
        background: "#000",
        display: "flex",
        flexDirection: "column",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      };

  const fab =
    "min-w-[52px] min-h-[52px] rounded-2xl bg-primary text-white text-lg font-bold shadow-lg flex items-center justify-center active:scale-95 border-2 border-secondary";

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
            Fullscreen · rotate · {kind}
          </p>
        </div>
      </button>

      {open && (
        <div
          style={shellStyle}
          role="dialog"
          aria-modal="true"
          aria-label={material.title}
          onContextMenu={(e) => e.preventDefault()}
          onClick={bumpChrome}
        >
          {/* White slide stage — full remaining space, bright */}
          <div
            className="relative flex-1 min-h-0 w-full overflow-hidden"
            style={{ background: "#FFFFFF" }}
          >
            {embedSrc ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white">
                    <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <p className="text-text-secondary text-sm">
                      Loading clear {kind}…
                    </p>
                  </div>
                )}
                {/*
                  Zoom the embed slightly so Office's letterbox bars are cropped
                  and text looks larger / clearer on a phone.
                */}
                <div
                  className="absolute inset-0"
                  style={{
                    transform: "scale(1.12)",
                    transformOrigin: "center center",
                    width: "100%",
                    height: "100%",
                  }}
                >
                  <iframe
                    key={engine + (signedUrl || "") + (landscape ? "L" : "P")}
                    title={material.title}
                    src={embedSrc}
                    className="absolute inset-0 w-full h-full border-0 bg-white"
                    allow="fullscreen"
                    allowFullScreen
                    onLoad={() => setIframeLoading(false)}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-white">
                <p className="font-heading font-semibold text-text-primary">
                  Cannot preview this format
                </p>
                <p className="text-sm text-text-secondary max-w-sm">
                  Ask the admin to upload a PDF for the sharpest reading.
                </p>
              </div>
            )}
          </div>

          {/* Floating controls — bold, always easy to find when chrome is on */}
          <div
            className="pointer-events-none absolute inset-0 z-30"
            style={{
              opacity: chromeVisible ? 1 : 0,
              transition: "opacity 200ms",
            }}
          >
            {/* Top bar */}
            <div
              className="pointer-events-auto absolute top-0 inset-x-0 flex items-center gap-2 px-3 py-2 bg-gradient-to-b from-black/80 to-transparent"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="flex-1 min-w-0 text-white text-sm font-semibold truncate drop-shadow">
                {material.title}
              </p>
              <button
                type="button"
                className="min-w-[48px] min-h-[48px] rounded-xl bg-white/20 text-white text-lg font-bold"
                disabled={downloading || cached || !signedUrl}
                onClick={() => void saveOffline()}
                aria-label="Save offline in app"
              >
                {downloading ? "…" : cached ? "✓" : "↓"}
              </button>
              <button
                type="button"
                className="min-w-[48px] min-h-[48px] rounded-xl bg-white/20 text-white text-2xl font-bold"
                onClick={() => {
                  if (window.history.state?.ebDocFs) window.history.back();
                  else close();
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {/* Bottom bar: engine + ROTATE (primary) */}
            <div
              className="pointer-events-auto absolute bottom-0 inset-x-0 px-3 py-3 bg-gradient-to-t from-black/85 to-transparent"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 max-w-lg mx-auto">
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={`min-w-[48px] min-h-[48px] rounded-xl text-sm font-bold ${
                      engine === "office"
                        ? "bg-secondary text-primary-dark"
                        : "bg-white/20 text-white"
                    }`}
                    onClick={() => switchEngine("office")}
                  >
                    MS
                  </button>
                  <button
                    type="button"
                    className={`min-w-[48px] min-h-[48px] rounded-xl text-sm font-bold ${
                      engine === "google"
                        ? "bg-secondary text-primary-dark"
                        : "bg-white/20 text-white"
                    }`}
                    onClick={() => switchEngine("google")}
                  >
                    G
                  </button>
                </div>

                {/* Primary action: ROTATE — fills whole phone via CSS landscape */}
                <button
                  type="button"
                  className={fab}
                  style={{ minWidth: 120 }}
                  onClick={() => {
                    setLandscape((v) => !v);
                    bumpChrome();
                  }}
                  aria-label={landscape ? "Portrait" : "Landscape full screen"}
                >
                  {landscape ? "↕ Portrait" : "↻ Rotate"}
                </button>
              </div>
              <p className="text-center text-white/50 text-[10px] mt-2">
                Tap slide arrows inside the viewer for next / previous · Swipe
                may work inside the slide area
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
