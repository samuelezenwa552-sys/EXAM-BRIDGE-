"use client";

/** Legacy stub — use PDFViewerSecure. No system download links. */
export default function PDFViewer({ title }: { title?: string; source?: string | null }) {
  return (
    <div className="w-full min-h-[120px] bg-primary-light/40 rounded-2xl border border-border flex items-center justify-center p-6">
      <p className="text-sm text-text-muted">
        {title || "PDF"} — open from the materials list (in-app reader)
      </p>
    </div>
  );
}
