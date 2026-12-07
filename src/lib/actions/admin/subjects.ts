"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function createSubject(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!name) return { success: false as const, error: "Name is required" };

  const supabase = await createClient();
  const { data: maxRow } = await supabase
    .from("subjects")
    .select("order_index")
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  const order_index = (maxRow?.order_index ?? -1) + 1;

  const { error } = await supabase.from("subjects").insert({
    name,
    slug: slugify(name),
    description,
    letter: name.charAt(0).toUpperCase(),
    order_index,
    is_active: true,
  });
  if (error) return { success: false as const, error: error.message };

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/dashboard");
  return { success: true as const };
}

export async function updateSubject(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  if (!id || !name) return { success: false as const, error: "Invalid input" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("subjects")
    .update({
      name,
      slug: slugify(name),
      description,
      letter: name.charAt(0).toUpperCase(),
    })
    .eq("id", id);
  if (error) return { success: false as const, error: error.message };

  revalidatePath("/admin/subjects");
  return { success: true as const };
}

export async function deleteSubject(id: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase.from("subjects").delete().eq("id", id);
  if (error) return { success: false as const, error: error.message };

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/dashboard");
  return { success: true as const };
}

export async function reorderSubject(id: string, direction: "up" | "down") {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("subjects")
    .select("id, order_index")
    .order("order_index");
  if (!rows?.length) return { success: false as const, error: "No subjects" };

  const idx = rows.findIndex((r: { id: string }) => r.id === id);
  if (idx < 0) return { success: false as const, error: "Not found" };
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= rows.length) {
    return { success: true as const };
  }

  const a = rows[idx];
  const b = rows[swapIdx];
  await supabase.from("subjects").update({ order_index: b.order_index }).eq("id", a.id);
  await supabase.from("subjects").update({ order_index: a.order_index }).eq("id", b.id);

  revalidatePath("/admin/subjects");
  return { success: true as const };
}


function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

const COVER_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

/** Signed upload URL for subject cover → covers/subjects/{id}/... */
export async function requestSubjectCoverUploadUrl(input: {
  subjectId: string;
  fileName: string;
  contentType: string;
  size: number;
}): Promise<
  | { signedUrl: string; path: string; bucket: string }
  | { error: string }
> {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };

  if (!input.subjectId) return { error: "Missing subject" };
  if (!COVER_MIME.includes(input.contentType as (typeof COVER_MIME)[number])) {
    return { error: "Use JPEG, PNG, or WebP only" };
  }
  if (input.size <= 0 || input.size > 8 * 1024 * 1024) {
    return { error: "Cover must be under 8 MB" };
  }

  const path = `subjects/${input.subjectId}/${Date.now()}-${sanitizeFilename(input.fileName)}`;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("covers")
      .createSignedUploadUrl(path);
    if (error || !data) {
      return { error: error?.message || "Could not create upload URL" };
    }
    return {
      signedUrl: data.signedUrl,
      path: data.path || path,
      bucket: "covers",
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Upload URL failed" };
  }
}

/** Persist cover path after successful client PUT. Keeps prior path if update fails. */
export async function setSubjectCover(input: {
  subjectId: string;
  path: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };
  if (!input.subjectId || !input.path) {
    return { success: false, error: "Invalid input" };
  }
  if (!input.path.startsWith(`subjects/${input.subjectId}/`)) {
    return { success: false, error: "Invalid cover path" };
  }

  const supabase = await createClient();
  const { data: prev } = await supabase
    .from("subjects")
    .select("cover_url")
    .eq("id", input.subjectId)
    .maybeSingle();

  const { error } = await supabase
    .from("subjects")
    .update({ cover_url: input.path })
    .eq("id", input.subjectId);

  if (error) {
    return { success: false, error: error.message };
  }

  // Best-effort: remove previous object after successful DB update
  if (prev?.cover_url && prev.cover_url !== input.path) {
    try {
      let old = prev.cover_url as string;
      if (old.startsWith("covers/")) old = old.slice(7);
      await createAdminClient().storage.from("covers").remove([old]);
    } catch {
      /* ignore */
    }
  }

  revalidatePath("/admin/subjects");
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function removeSubjectCover(
  subjectId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false, error: auth.error };
  if (!subjectId) return { success: false, error: "Missing subject" };

  const supabase = await createClient();
  const { data: prev } = await supabase
    .from("subjects")
    .select("cover_url")
    .eq("id", subjectId)
    .maybeSingle();

  const { error } = await supabase
    .from("subjects")
    .update({ cover_url: null })
    .eq("id", subjectId);
  if (error) return { success: false, error: error.message };

  if (prev?.cover_url) {
    try {
      let path = prev.cover_url as string;
      if (path.startsWith("covers/")) path = path.slice(7);
      await createAdminClient().storage.from("covers").remove([path]);
    } catch {
      /* ignore */
    }
  }

  revalidatePath("/admin/subjects");
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  return { success: true };
}
