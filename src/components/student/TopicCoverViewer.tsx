/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";

type Props = { imageUrl: string | null; title: string };

export default function TopicCoverViewer({ imageUrl, title }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => imageUrl && setOpen(true)} disabled={!imageUrl} aria-label={imageUrl ? `Open ${title} cover image` : "Topic cover image unavailable"} className="group block w-full overflow-hidden rounded-[1.8rem] bg-gradient-to-br from-emerald-900 via-emerald-700 to-sky-800 text-left shadow-[0_18px_45px_rgba(6,78,59,0.20)] ring-1 ring-white/70 disabled:cursor-default">
        <div className="relative aspect-[16/9] sm:aspect-[2.15/1] w-full">
          {imageUrl ? <img src={imageUrl} alt={`${title} topic cover`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]" /> : <div className="flex h-full items-center justify-center p-8 text-center text-white/90"><span className="text-2xl font-extrabold">{title}</span></div>}
          {imageUrl && <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">Tap to view full image ↗</span>}
        </div>
      </button>
      <h1 className="px-1 text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#073b31]">{title}</h1>
      {open && imageUrl && (
        <div role="dialog" aria-modal="true" aria-label={`${title} image viewer`} className="fixed inset-0 z-[120] flex items-center justify-center bg-black p-3 sm:p-6" onClick={() => setOpen(false)}>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close image viewer" className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl font-bold text-slate-900 shadow-xl">×</button>
          <img src={imageUrl} alt={`${title} full-size topic image`} onClick={(event) => event.stopPropagation()} className="max-h-[94vh] max-w-full object-contain" />
        </div>
      )}
    </>
  );
}
