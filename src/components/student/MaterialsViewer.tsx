"use client";

import { useTransition } from "react";
import Button from "@/components/ui/Button";
import VideoPlayerSecure from "@/components/student/VideoPlayerSecure";
import PDFViewerSecure from "@/components/student/PDFViewerSecure";
import DocumentViewerSecure from "@/components/student/DocumentViewerSecure";
import ImageGallery from "@/components/student/ImageGallery";
import { markTopicProgress } from "@/app/actions/progress";
import { useToast } from "@/components/ui/Toast";

type Material = {
  id: string;
  type: "video" | "pdf" | "image" | "summary_image" | "document";
  title: string;
  source: string | null;
  source_type?: string | null;
  cover_url?: string | null;
  availability?: "held" | "released" | null;
};

const COMING_SOON =
  "Video lessons for this topic are coming soon. We are preparing quality lessons to make your learning experience better. Please check back later.";

const HELD_DOC =
  "This learning material is temporarily unavailable. Please check back later.";

function isReleased(m: Material): boolean {
  return (m.availability || "held") === "released";
}

function videoPlayable(m: Material, videosGlobal: "hold" | "release"): boolean {
  return isReleased(m) && videosGlobal === "release";
}

function ComingSoonCard({ title }: { title: string }) {
  return (
    <div className="w-full rounded-2xl border border-border bg-surface overflow-hidden shadow-sm">
      <div className="aspect-video bg-gradient-to-br from-primary-light via-cream to-accent-light flex flex-col items-center justify-center gap-2 px-4 text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-primary bg-white/80 px-3 py-1 rounded-full">
          Coming soon
        </span>
        <p className="text-sm font-heading font-semibold text-text-primary max-w-sm">
          {title}
        </p>
        <p className="text-xs text-text-secondary max-w-md leading-relaxed">
          {COMING_SOON}
        </p>
      </div>
    </div>
  );
}

function HeldDocumentCard({
  title,
  kind,
}: {
  title: string;
  kind: string;
}) {
  return (
    <div className="w-full rounded-2xl border border-amber-200 bg-amber-50/80 p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full bg-amber-200 text-amber-950">
          On hold
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text-primary truncate">{title}</p>
          <p className="text-xs text-text-muted uppercase mt-0.5">{kind}</p>
          <p className="text-xs text-text-secondary mt-2 leading-relaxed">{HELD_DOC}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Student materials list.
 * Open-only cards; all materials are streamed in the in-app viewers.
 * Availability is enforced on the server; this UI mirrors the same rules.
 */
export default function MaterialsViewer({
  topicId,
  materials,
  subjectTitle,
  topicTitle,
  videosGlobal = "hold",
}: {
  topicId: string;
  materials: Material[];
  subjectTitle?: string;
  topicTitle?: string;
  videosGlobal?: "hold" | "release";
}) {
  const { showToast } = useToast();
  const [pending, startTransition] = useTransition();

  const summaries = materials.filter((m) => m.type === "summary_image");
  const galleryImages = materials.filter((m) => m.type === "image");
  const others = materials.filter(
    (m) => m.type !== "image" && m.type !== "summary_image"
  );

  return (
    <div className="space-y-5">
      {summaries.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <p className="text-sm font-heading font-semibold text-text-primary mb-2">
            Topic summary
          </p>
          <p className="text-xs text-text-muted mb-3">
            Tap an image to view fullscreen in the app.
          </p>
          <ImageGallery
            images={summaries
              .filter((i) => isReleased(i))
              .map((i) => ({
                id: i.id,
                title: i.title,
                source: i.source,
              }))}
          />
        </div>
      )}

      {others.map((m) => {
        if (m.type === "video") {
          if (!videoPlayable(m, videosGlobal)) {
            return <ComingSoonCard key={m.id} title={m.title} />;
          }
          return (
            <div key={m.id} className="w-full">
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
            </div>
          );
        }

        if (m.type === "pdf") {
          if (!isReleased(m)) {
            return (
              <HeldDocumentCard key={m.id} title={m.title} kind="PDF" />
            );
          }
          return (
            <div key={m.id} className="w-full">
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
            </div>
          );
        }

        if (m.type === "document") {
          if (!isReleased(m)) {
            return (
              <HeldDocumentCard key={m.id} title={m.title} kind="Document" />
            );
          }
          return (
            <div key={m.id} className="w-full">
              <DocumentViewerSecure
                material={{
                  id: m.id,
                  title: m.title,
                  source: m.source,
                  cover_url: m.cover_url,
                }}
                subjectTitle={subjectTitle}
                topicTitle={topicTitle}
              />
            </div>
          );
        }

        return null;
      })}

      {galleryImages.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <p className="text-sm font-medium mb-3">Images</p>
          {galleryImages.some((i) => !isReleased(i)) && (
            <p className="text-xs text-text-muted mb-2">
              Some images are on hold and hidden until released.
            </p>
          )}
          <ImageGallery
            images={galleryImages
              .filter((i) => isReleased(i))
              .map((i) => ({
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
