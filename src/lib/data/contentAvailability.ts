import { createClient } from "@/lib/supabase/server";

export type MaterialAvailability = "held" | "released";
export type VideosGlobal = "hold" | "release";

/** Global video gate. Missing key → hold (safe for launch). */
export async function getVideosGlobal(): Promise<VideosGlobal> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "videos_global")
      .maybeSingle();
    const v = (data?.value || "hold").trim().toLowerCase();
    return v === "release" ? "release" : "hold";
  } catch {
    return "hold";
  }
}

/**
 * Pure rules:
 * - Non-video: released only.
 * - Video: global release AND individual released.
 */
export function canAccessMaterial(input: {
  type: string;
  availability: string | null | undefined;
  videosGlobal: VideosGlobal;
}): { ok: true } | { ok: false; reason: "held" | "video_global_hold" } {
  const avail = (input.availability || "held").toLowerCase();
  if (avail !== "released") {
    return { ok: false, reason: "held" };
  }
  if (input.type === "video" && input.videosGlobal !== "release") {
    return { ok: false, reason: "video_global_hold" };
  }
  return { ok: true };
}

export function comingSoonMessage(): string {
  return "Video lessons for this topic are coming soon. We are preparing quality lessons to make your learning experience better. Please check back later.";
}

export function heldDocumentMessage(): string {
  return "This learning material is temporarily unavailable. Please check back later.";
}
