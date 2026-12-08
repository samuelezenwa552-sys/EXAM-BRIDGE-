"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { getMaterialSignedUrl } from "@/lib/actions/student/materials";

type ImageItem = {
  id: string;
  title: string;
  source: string | null;
};

/**
 * In-app image viewer only.
 * - Grid: tap to open fullscreen (no download control on the card)
 * - Fullscreen: pinch/double-tap zoom, arrows, close — never saves to phone gallery
 */
export default function ImageGallery({ images }: { images: ImageItem[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});

  // Resolve private storage paths → signed URLs for display
  useEffect(() => {
    let cancelled = false;
    async function resolveAll() {
      for (const img of images) {
        if (!img.id) continue;
        if (img.source?.startsWith("http") || img.source?.startsWith("blob:")) {
          if (!cancelled) {
            setUrls((prev) => ({ ...prev, [img.id]: img.source as string }));
          }
          continue;
        }
        setLoadingIds((p) => ({ ...p, [img.id]: true }));
        try {
          const res = await getMaterialSignedUrl(img.id);
          if (!cancelled && "url" in res) {
            setUrls((prev) => ({ ...prev, [img.id]: res.url }));
          }
        } catch {
          /* leave empty */
        } finally {
          if (!cancelled) {
            setLoadingIds((p) => {
              const next = { ...p };
              delete next[img.id];
              return next;
            });
          }
        }
      }
    }
    void resolveAll();
    return () => {
      cancelled = true;
    };
  }, [images]);

  const active = index !== null ? images[index] : null;
  const activeUrl = active ? urls[active.id] : null;

  function open(i: number) {
    setIndex(i);
    setScale(1);
    document.body.style.overflow = "hidden";
    window.history.pushState({ ebImgFs: true }, "");
  }

  function close() {
    setIndex(null);
    setScale(1);
    document.body.style.overflow = "";
  }

  useEffect(() => {
    if (index === null) return;
    const onPop = () => close();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [index]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (window.history.state?.ebImgFs) window.history.back();
        else close();
      }
      if (e.key === "ArrowLeft" && index > 0) setIndex(index - 1);
      if (e.key === "ArrowRight" && index < images.length - 1)
        setIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length]);

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {images.map((img, i) => {
          const url = urls[img.id];
          const loading = loadingIds[img.id];
          return (
            <button
              key={img.id}
              type="button"
              onClick={() => open(i)}
              className="aspect-square rounded-xl overflow-hidden bg-primary-light border border-border relative"
            >
              {url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={url}
                  alt={img.title}
                  className="w-full h-full object-cover"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2">
                  <p className="text-xs text-text-muted text-center">
                    {loading ? "Loading…" : img.title}
                  </p>
                </div>
              )}
              <span className="absolute bottom-1 left-1 right-1 text-[10px] text-white bg-black/40 rounded px-1 py-0.5 truncate text-center">
                Tap to open
              </span>
            </button>
          );
        })}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-[200] bg-[#0A0A0A] flex flex-col select-none"
          style={{
            width: "100vw",
            height: "100dvh",
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => {
            if (window.history.state?.ebImgFs) window.history.back();
            else close();
          }}
        >
          <div
            className="absolute top-3 right-3 z-30"
            style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close"
              className="min-w-[44px] min-h-[44px] rounded-full bg-black/50 text-white text-xl"
              onClick={() => {
                if (window.history.state?.ebImgFs) window.history.back();
                else close();
              }}
            >
              ×
            </button>
          </div>

          <div className="absolute top-3 left-3 z-20 max-w-[70%] pointer-events-none">
            <p className="text-white text-sm font-semibold truncate drop-shadow">
              {active.title}
            </p>
            <p className="text-white/60 text-[11px]">
              In-app view · Double-tap to zoom
            </p>
          </div>

          <div className="flex-1 flex items-center justify-center min-h-0 p-2">
            {activeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeUrl}
                alt={active.title}
                draggable={false}
                className={cn(
                  "max-w-full max-h-full object-contain transition-transform duration-200"
                )}
                style={{ transform: `scale(${scale})` }}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setScale((s) => (s > 1 ? 1 : 2));
                }}
                onContextMenu={(e) => e.preventDefault()}
              />
            ) : (
              <p className="text-white/70 text-sm">Could not load image</p>
            )}
          </div>

          {images.length > 1 && (
            <div
              className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-1 pointer-events-none"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="pointer-events-auto min-w-[44px] min-h-[44px] rounded-full bg-black/40 text-white disabled:opacity-30"
                disabled={index === 0}
                onClick={() => index !== null && index > 0 && setIndex(index - 1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="pointer-events-auto min-w-[44px] min-h-[44px] rounded-full bg-black/40 text-white disabled:opacity-30"
                disabled={index === null || index >= images.length - 1}
                onClick={() =>
                  index !== null &&
                  index < images.length - 1 &&
                  setIndex(index + 1)
                }
              >
                ›
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
