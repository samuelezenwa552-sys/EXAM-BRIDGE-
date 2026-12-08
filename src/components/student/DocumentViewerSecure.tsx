"use client";

/**
 * In-app PPT / Word / Excel viewer — sharp + full-phone.
 *
 * Blur fix: Office Online often paints a small canvas then upscales (soft text).
 * We do the opposite — supersample:
 *   iframe is laid out at ~1280×720 CSS px, then scaled DOWN to fit the phone.
 * Scaling a high-res render down stays much sharper than scaling a low-res render up.
 *
 * Landscape fill uses CSS rotate(90°) so the long edge of the phone is used
 * even when screen.orientation.lock is blocked.
 *
 * Chrome (menus) only appear when the student taps the center; auto-hide.
 * Never opens the file URL in the browser (no phone download).
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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

/** Internal render size for supersampling (desktop-ish, then scale down). */
const RENDER_W = 1280;
const RENDER_H = 720;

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
  const stageRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [cached, setCached] = useState(false);
  const [engine, setEngine] = useState<ViewerEngine>("office");
  const [landscape, setLandscape] = useState(true);
  const [chromeVisible, setChromeVisible] = useState(false);
  const [stageSize, setStageSize] = useState({ w: 360, h: 640 });
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const kind = kindFrom(material.title, material.source);
  const canEmbed = supportsEmbed(material.title, material.source);
  const cacheKey = useMemo(() => `material:${material.id}`, [material.id]);

  useEffect(() => {
    void getFile(cacheKey).then((r) => setCached(Boolean(r)));
  }, [cacheKey]);

  const measureStage = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // In CSS-rotated landscape, getBoundingClientRect is already in screen space
    if (r.width > 0 && r.height > 0) {
      setStageSize({ w: r.width, h: r.height });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    measureStage();
    const onResize = () => measureStage();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    const t = setTimeout(measureStage, 100);
    const t2 = setTimeout(measureStage, 400);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [open, landscape, measureStage]);

  const bumpChrome = useCallback(() => {
    setChromeVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setChromeVisible(false), 3500);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setSignedUrl(null);
    setIframeLoading(true);
    setLandscape(true);
    setChromeVisible(false);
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
    // Try browser fullscreen to cover status/battery bar
    const root = document.documentElement;
    const req =
      root.requestFullscreen?.bind(root) ||
      (
        root as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        }
      ).webkitRequestFullscreen?.bind(root);
    try {
      void req?.();
    } catch {
      /* ignore */
    }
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
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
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
      setOpen(true);
      setIframeLoading(true);
      setLandscape(true);
      setChromeVisible(false);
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

  // Scale factor: fit RENDER_W x RENDER_H into stage, cover (crop letterbox)
  const scale = Math.max(
    stageSize.w / RENDER_W,
    stageSize.h / RENDER_H
  );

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
      };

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
            Fullscreen · tap center for menu · {kind}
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
        >
          {/* Full-bleed bright stage */}
          <div
            ref={stageRef}
            className="relative flex-1 min-h-0 w-full overflow-hidden bg-white"
            onClick={(e) => {
              // Only toggle chrome when tapping the stage (center area)
              e.stopPropagation();
              if (chromeVisible) setChromeVisible(false);
              else bumpChrome();
            }}
          >
            {embedSrc ? (
              <>
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white">
                    <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <p className="text-text-secondary text-sm">
                      Preparing sharp {kind}…
                    </p>
                  </div>
                )}
                {/*
                  Supersample: paint Office/Google at RENDER_W×RENDER_H,
                  then scale down to cover the stage (sharper text).
                */}
                <div
                  className="absolute left-1/2 top-1/2"
                  style={{
                    width: RENDER_W,
                    height: RENDER_H,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                    transformOrigin: "center center",
                  }}
                >
                  <iframe
                    key={engine + (signedUrl || "")}
                    title={material.title}
                    src={embedSrc}
                    width={RENDER_W}
                    height={RENDER_H}
                    className="border-0 bg-white block"
                    style={{ width: RENDER_W, height: RENDER_H }}
                    allow="fullscreen"
                    allowFullScreen
                    onLoad={() => {
                      setIframeLoading(false);
                      measureStage();
                    }}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="font-heading font-semibold text-text-primary">
                  Cannot preview this format
                </p>
                <p className="text-sm text-text-secondary max-w-sm">
                  For the sharpest lesson slides, ask the admin to upload a PDF
                  of this presentation.
                </p>
              </div>
            )}
          </div>

          {/* Menus — only after center tap */}
          {chromeVisible && (
            <div className="pointer-events-none absolute inset-0 z-30">
              <div
                className="pointer-events-auto absolute top-0 inset-x-0 flex items-center gap-2 px-3 py-2 bg-black/70"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="flex-1 min-w-0 text-white text-sm font-semibold truncate">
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

              <div
                className="pointer-events-auto absolute bottom-0 inset-x-0 px-3 py-3 bg-black/75"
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

                  <button
                    type="button"
                    className="min-h-[52px] px-5 rounded-2xl bg-primary text-white text-base font-bold border-2 border-secondary shadow-lg"
                    onClick={() => {
                      setLandscape((v) => !v);
                      setTimeout(measureStage, 50);
                      bumpChrome();
                    }}
                  >
                    {landscape ? "↕ Portrait" : "↻ Landscape"}
                  </button>
                </div>
                <p className="text-center text-white/45 text-[10px] mt-2">
                  Tap center of slide to hide menu · Use slide arrows for next
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
