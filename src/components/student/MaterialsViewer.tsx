"use client";

import { useTransition } from "react";
import Button from "@/components/ui/Button";
import VideoPlayerSecure from "@/components/student/VideoPlayerSecure";
import PDFViewerSecure from "@/components/student/PDFViewerSecure";
import ImageGallery from "@/components/student/ImageGallery";
import DocumentMaterialCard from "@/components/student/DocumentMaterialCard";
import { markTopicProgress } from "@/app/actions/progress";
import { useToast } from "@/components/ui/Toast";

type Material = {
  id: string;
  type: "video" | "pdf" | "image" | "summary_image" | "document";
  title: string;
  source: string | null;
  source_type?: string | null;
  cover_url?: string | null;
};

export default function MaterialsViewer({
  topicId,
  materials,
  subjectTitle,
  topicTitle,
}: {
  topicId: string;
  materials: Material[];
  subjectTitle?: string;
  topicTitle?: string;
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();
  const images = materials.filter((m) => m.type === "image");
  const others = materials.filter((m) => m.type !== "image");

  return (
    <div className="space-y-5">
      {others.map((m) => (
        <div key={m.id} className="w-full">
          {m.type === "video" && (
            <VideoPlayerSecure
              material={{
                id: m.id,
                title: m.title,
                source: m.source,
                source_type: m.source_type,
                cover_url: m.cover_url,
              }}
              subjectTitle={subjectTitle}
              topicTitle={topicTitle}
            />
          )}
          {m.type === "pdf" && (
            <PDFViewerSecure
              material={{
                id: m.id,
                title: m.title,
                source: m.source,
                source_type: m.source_type,
                cover_url: m.cover_url,
              }}
              subjectTitle={subjectTitle}
              topicTitle={topicTitle}
            />
          )}
          {m.type === "document" && (
            <DocumentMaterialCard
              material={{ id: m.id, title: m.title, type: m.type }}
            />
          )}
        </div>
      ))}
      {images.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <p className="text-sm font-medium mb-3">Images</p>
          <ImageGallery
            images={images.map((i) => ({
              id: i.id,
              title: i.title,
              source: i.source,
            }))}
          />
        </div>
      )}
      <Button
        size="sm"
        variant="outline"
        className="w-full min-h-[44px] sm:w-auto"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await markTopicProgress(topicId, 100, true);
            if (!res.success) showToast(res.error || "Failed", "error");
            else showToast("Marked as complete", "success");
          })
        }
      >
        Mark topic complete
      </Button>
    </div>
  );
}
