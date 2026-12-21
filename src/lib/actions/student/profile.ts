"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(input: {
  firstName: string;
  middleName?: string;
  lastName: string;
  phone: string;
  stateOfOrigin?: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not signed in" };

    const first_name = input.firstName.trim();
    const middle_name = (input.middleName || "").trim();
    const last_name = input.lastName.trim();
    if (!first_name || !last_name)
      return { success: false, error: "First name and last name are required" };

    // Keep the combined full_name for backward compatibility with all
    // existing screens, and persist the structured fields separately.
    const full_name = [first_name, middle_name, last_name]
      .filter(Boolean)
      .join(" ");

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name,
        first_name,
        middle_name: middle_name || null,
        last_name,
        phone: input.phone.trim() || null,
        state_of_origin: input.stateOfOrigin?.trim() || null,
      })
      .eq("id", user.id);

    if (error) return { success: false, error: error.message };
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Update failed",
    };
  }
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return { success: false, error: "Not signed in" };

    if (!input.newPassword || input.newPassword.length < 6) {
      return { success: false, error: "New password must be at least 6 characters" };
    }

    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: input.currentPassword,
    });
    if (signErr) {
      return { success: false, error: "Current password is incorrect" };
    }

    const { error } = await supabase.auth.updateUser({
      password: input.newPassword,
    });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Password change failed",
    };
  }
}
