"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  canAccessMaterial,
  getVideosGlobal,
  comingSoonMessage,
  heldDocumentMessage,
} from "@/lib/data/contentAvailability";

export type SignedUrlResult =
  | { url: string; expiresAt?: string; subscriptionExpiresAt?: string | null }
  | { error: string };

export type MaterialAccessResult =
  | { ok: true; type: string; title: string }
  | {
      ok: false;
      error: string;
      code: "auth" | "subscription" | "held" | "video_global_hold" | "not_found";
    };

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

/** Online check for Downloads — no URL issued. */
export async function checkMaterialAccess(
  materialId: string
): Promise<MaterialAccessResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not signed in", code: "auth" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_expires_at")
      .eq("id", user.id)
      .maybeSingle();
    const expiresAt = profile?.subscription_expires_at ?? null;
    if (!expiresAt || new Date(expiresAt) <= new Date()) {
      return { ok: false, error: "Subscription required", code: "subscription" };
    }

    const { data: material, error: matErr } = await supabase
      .from("materials")
      .select("id, type, title, availability")
      .eq("id", materialId)
      .maybeSingle();

    if (matErr || !material) {
      return { ok: false, error: "Material not found", code: "not_found" };
    }

    const videosGlobal = await getVideosGlobal();
    const gate = canAccessMaterial({
      type: material.type as string,
      availability: (material as { availability?: string }).availability,
      videosGlobal,
    });
    if (!gate.ok) {
      if (gate.reason === "video_global_hold") {
        return {
          ok: false,
          error: comingSoonMessage(),
          code: "video_global_hold",
        };
      }
      return {
        ok: false,
        error:
          material.type === "video"
            ? comingSoonMessage()
            : heldDocumentMessage(),
        code: "held",
      };
    }

    return {
      ok: true,
      type: material.type as string,
      title: material.title as string,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Access check failed",
      code: "not_found",
    };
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
      .select("id, type, source, source_type, title, availability")
      .eq("id", materialId)
      .maybeSingle();

    if (matErr || !material?.source) {
      return { error: "Material not found" };
    }

    const videosGlobal = await getVideosGlobal();
    const gate = canAccessMaterial({
      type: material.type as string,
      availability: (material as { availability?: string }).availability,
      videosGlobal,
    });
    if (!gate.ok) {
      if (gate.reason === "video_global_hold" || material.type === "video") {
        return { error: comingSoonMessage() };
      }
      return { error: heldDocumentMessage() };
    }

    const sourceType = (material.source_type as string) || "supabase";

    try {
      await supabase.from("activity_logs").insert({
        student_id: user.id,
        action: "material_access",
        metadata: { materialId, type: material.type },
      });
    } catch {
      /* optional */
    }

    if (sourceType === "cloudflare") {
      const id = material.source as string;
      const url = id.startsWith("http")
        ? id
        : `https://customer.cloudflarestream.com/${id}/manifest/video.m3u8`;
      return { url, subscriptionExpiresAt: expiresAt };
    }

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
      return {
        url: material.source as string,
        subscriptionExpiresAt: expiresAt,
      };
    }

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

export async function getTopicSummaryImageUrl(
  topicId: string
): Promise<{ url: string } | { error: string }> {
  try {
    const supabase = await createClient();
    const { data: material } = await supabase
      .from("materials")
      .select("id, type, source, source_type, availability")
      .eq("topic_id", topicId)
      .eq("type", "summary_image")
      .order("order_index")
      .limit(1)
      .maybeSingle();

    if (!material?.source) return { error: "No summary image" };

    const avail = (
      (material as { availability?: string }).availability || "released"
    ).toLowerCase();
    if (avail === "held") return { error: "Summary temporarily unavailable" };

    if ((material.source as string).startsWith("http")) {
      return { url: material.source as string };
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
      return { error: error?.message || "Could not load image" };
    }
    return { url: signed.signedUrl };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to load summary image",
    };
  }
}

export async function getMaterialCoverUrl(
  materialId: string
): Promise<{ url: string } | { error: string }> {
  try {
    const supabase = await createClient();
    const { data: material } = await supabase
      .from("materials")
      .select("cover_url")
      .eq("id", materialId)
      .maybeSingle();
    if (!material?.cover_url) return { error: "No cover" };
    const path = material.cover_url as string;
    if (path.startsWith("http")) return { url: path };
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("covers")
      .createSignedUrl(path, 600);
    if (error || !data?.signedUrl) {
      return { error: error?.message || "Could not load cover" };
    }
    return { url: data.signedUrl };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Failed to load cover",
    };
  }
}


/**
 * Sign a covers-bucket path (or return absolute URL).
 * Used by SubjectCard, CoverThumb, VideoPlayerSecure, admin subjects.
 * Does not gate on material availability — covers are display-only.
 */
export async function getCoverSignedUrl(
  coverPath: string | null | undefined
): Promise<{ url: string } | { error: string }> {
  try {
    if (!coverPath || !String(coverPath).trim()) {
      return { error: "No cover path" };
    }
    const path = String(coverPath).trim();
    if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:")) {
      return { url: path };
    }
    let objectPath = path;
    let bucket = "covers";
    if (objectPath.startsWith("covers/")) {
      objectPath = objectPath.slice("covers/".length);
    } else if (objectPath.startsWith("materials/")) {
      bucket = "materials";
      objectPath = objectPath.slice("materials/".length);
    }
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(bucket)
      .createSignedUrl(objectPath, 60 * 60);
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
