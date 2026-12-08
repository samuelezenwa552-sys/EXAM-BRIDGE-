"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type SignedUrlResult =
  | { url: string; expiresAt?: string; subscriptionExpiresAt?: string | null }
  | { error: string };

export async function getMySubscriptionStatus(): Promise<{
  active: boolean;
  expiresAt: string | null;
}> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { active: false, expiresAt: null };
    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_expires_at")
      .eq("id", user.id)
      .maybeSingle();
    const expiresAt = profile?.subscription_expires_at ?? null;
    const active = !!expiresAt && new Date(expiresAt) > new Date();
    return { active, expiresAt };
  } catch {
    return { active: false, expiresAt: null };
  }
}

export async function getMaterialSignedUrl(
  materialId: string
): Promise<SignedUrlResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Not signed in" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_expires_at")
      .eq("id", user.id)
      .maybeSingle();

    const expiresAt = profile?.subscription_expires_at ?? null;
    if (!expiresAt || new Date(expiresAt) <= new Date()) {
      return { error: "Subscription required" };
    }

    const { data: material, error: matErr } = await supabase
      .from("materials")
      .select("id, type, source, source_type, title")
      .eq("id", materialId)
      .maybeSingle();

    if (matErr || !material?.source) {
      return { error: "Material not found" };
    }

    const sourceType = (material.source_type as string) || "supabase";

    // activity log (best-effort)
    try {
      await supabase.from("activity_logs").insert({
        student_id: user.id,
        action: "material_access",
        metadata: { materialId, type: material.type },
      });
    } catch {
      /* table may not exist */
    }

    if (sourceType === "cloudflare") {
      // Plain stream URL until token auth is added
      const id = material.source;
      const url = id.startsWith("http")
        ? id
        : `https://customer.cloudflarestream.com/${id}/manifest/video.m3u8`;
      return { url, subscriptionExpiresAt: expiresAt };
    }

    // supabase storage path: may be "videos/..." or relative "topicId/file"
    let path = material.source as string;
    let bucket =
      material.type === "pdf"
        ? "pdfs"
        : material.type === "summary_image" ||
            material.type === "image" ||
            material.type === "document"
          ? "materials"
          : "videos";
    if (path.startsWith("videos/")) {
      bucket = "videos";
      path = path.slice("videos/".length);
    } else if (path.startsWith("pdfs/")) {
      bucket = "pdfs";
      path = path.slice("pdfs/".length);
    } else if (path.startsWith("materials/")) {
      bucket = "materials";
      path = path.slice("materials/".length);
    } else if (
      (material.type === "image" || material.type === "summary_image") &&
      path.startsWith("http")
    ) {
      return { url: material.source, subscriptionExpiresAt: expiresAt };
    }

    // Prefer admin client for reliable signed URLs on private buckets.
    // Documents need a longer TTL so Microsoft Office Online can fetch the file.
    const ttlSeconds =
      material.type === "document" ? 3600 : material.type === "pdf" ? 900 : 600;
    const admin = createAdminClient();
    const { data: signed, error: signErr } = await admin.storage
      .from(bucket)
      .createSignedUrl(path, ttlSeconds);

    if (signErr || !signed?.signedUrl) {
      return { error: signErr?.message || "Could not create signed URL" };
    }

    return {
      url: signed.signedUrl,
      subscriptionExpiresAt: expiresAt,
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to load material",
    };
  }
}

/** Topic hero summary image — no subscription required. */
export async function getTopicSummaryImageUrl(
  topicId: string
): Promise<{ url: string } | { error: string }> {
  try {
    const supabase = await createClient();
    const { data: material } = await supabase
      .from("materials")
      .select("id, type, source, source_type")
      .eq("topic_id", topicId)
      .eq("type", "summary_image")
      .order("order_index")
      .limit(1)
      .maybeSingle();

    if (!material?.source) return { error: "No summary image" };

    if (material.source.startsWith("http")) {
      return { url: material.source };
    }

    let path = material.source as string;
    let bucket = "materials";
    if (path.startsWith("materials/")) {
      path = path.slice("materials/".length);
    } else if (path.startsWith("videos/")) {
      bucket = "videos";
      path = path.slice("videos/".length);
    }

    const admin = createAdminClient();
    const { data: signed, error } = await admin.storage
      .from(bucket)
      .createSignedUrl(path, 600);
    if (error || !signed?.signedUrl) {
      return { error: error?.message || "Could not sign URL" };
    }
    return { url: signed.signedUrl };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed" };
  }
}

/** Signed URL for a material cover image (private covers bucket). */
export async function getCoverSignedUrl(
  coverPath: string | null | undefined
): Promise<{ url: string } | { error: string }> {
  if (!coverPath) return { error: "No cover" };
  try {
    if (coverPath.startsWith("http")) return { url: coverPath };

    let path = coverPath;
    if (path.startsWith("covers/")) path = path.slice("covers/".length);

    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("covers")
      .createSignedUrl(path, 600);
    if (error || !data?.signedUrl) {
      return { error: error?.message || "Could not sign cover URL" };
    }
    return { url: data.signedUrl };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to load cover",
    };
  }
}
