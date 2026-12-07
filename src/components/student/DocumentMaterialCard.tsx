"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { getMaterialSignedUrl } from "@/lib/actions/student/materials";
import { useToast } from "@/components/ui/Toast";

function labelForTitle(title: string): string {
  const lower = title.toLowerCase();
  if (lower.endsWith(".pptx") || lower.endsWith(".ppt")) return "PowerPoint";
  if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "Word";
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "Excel";
  if (lower.endsWith(".csv")) return "CSV";
  if (lower.endsWith(".pdf")) return "PDF";
  if (lower.endsWith(".txt") || lower.endsWith(".rtf")) return "Text";
  if (lower.endsWith(".odt") || lower.endsWith(".ods") || lower.endsWith(".odp"))
    return "OpenDocument";
  return "Document";
}

export default function DocumentMaterialCard({
  material,
}: {
  material: { id: string; title: string; type: string };
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const kind = labelForTitle(material.title);

  async function openDoc() {
    setLoading(true);
    try {
      const res = await getMaterialSignedUrl(material.id);
      if ("error" in res) {
        showToast(res.error, "error");
        return;
      }
      // Open original file (download/open). No false in-app Office preview.
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch {
      showToast("Could not open document", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-primary uppercase tracking-wide">
          {kind}
        </p>
        <p className="font-heading font-semibold text-text-primary truncate">
          {material.title}
        </p>
        <p className="text-xs text-text-muted mt-0.5">
          Opens the original file. In-app slide/word preview is not available for
          this format.
        </p>
      </div>
      <Button size="sm" loading={loading} onClick={openDoc}>
        Open / Download
      </Button>
    </div>
  );
}
