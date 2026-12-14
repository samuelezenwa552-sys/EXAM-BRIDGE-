"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  attributeReferralOnSignup,
  ensureStudentReferralProfile,
} from "@/lib/actions/referral/core";
import { generateReferralCode } from "@/lib/data/referral/codes";
import { getReferralSettings } from "@/lib/data/referral/settings";

export type AuthResult = { error?: string; success?: boolean; userId?: string; fullName?: string; email?: string };

const GENERIC_AUTH_ERROR = "Invalid email or password.";

export async function signUpStudent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  const phone = String(formData.get("phone") || "").trim();
  const stateOfOrigin = String(formData.get("stateOfOrigin") || "").trim();
  let subjectIds: string[] = [];
  try {
    const parsed = JSON.parse(String(formData.get("subjectIds") || "[]"));
    if (Array.isArray(parsed)) subjectIds = [...new Set(parsed.filter((v): v is string => typeof v === "string"))];
  } catch { /* invalid subject selection handled below */ }

  if (!email || !password || !firstName || !lastName) {
    return { error: "First name, surname, email and password are required." };
  }
  if (!stateOfOrigin) {
    return { error: "State of origin is required." };
  }
  if (!subjectIds.length) return { error: "Select at least one subject." };
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const referralCode = String(formData.get("ref") || formData.get("referralCode") || "").trim();

  const supabase = await createClient();
  const { data: validSubjects, error: subjectError } = await supabase
    .from("subjects")
    .select("id")
    .in("id", subjectIds)
    .eq("is_active", true);
  if (subjectError) return { error: "Could not validate your subject selections. Please try again." };
  subjectIds = (validSubjects || []).map((row: { id: string }) => row.id);
  if (!subjectIds.length) return { error: "Please select at least one available subject." };

  const { data: signData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        phone,
        state_of_origin: stateOfOrigin,
        account_type: "student",
        subject_ids: subjectIds,
      },
    },
  });

  if (error) return { error: error.message };

  const userId = signData.user?.id;
  if (userId) {
    try {
      await attributeReferralOnSignup(userId, referralCode || null);
      await ensureStudentReferralProfile(userId);
    } catch (e) {
      console.error("post-signup referral", e);
    }
  }
  redirect("/dashboard");
}

export async function signUpAgent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  const phone = String(formData.get("phone") || "").trim();
  const stateOfOrigin = String(formData.get("stateOfOrigin") || "").trim();

  if (!email || !password || !firstName || !lastName) {
    return { error: "First name, surname, email and password are required." };
  }
  if (!stateOfOrigin) {
    return { error: "State of origin is required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen) {
    return { error: "Independent agent registration is currently closed." };
  }

  const supabase = await createClient();
  // One Auth account = student identity. Agent capability is separate (referral_profiles).
  const { data: signData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        phone,
        state_of_origin: stateOfOrigin,
        account_type: "student",
      },
    },
  });
  if (error) {
    const msg = error.message || "";
    if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("registered")) {
      return {
        error:
          "This email is already registered. Sign in, then apply as an agent from your student account.",
      };
    }
    return { error: msg };
  }
  const userId = signData.user?.id;
  if (!userId) {
    return {
      error:
        "Account created. Confirm your email if required, then sign in and open Apply as agent from your profile.",
    };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return {
      error:
        "Server is missing SUPABASE_SERVICE_ROLE_KEY. Agent application cannot be saved. Contact support.",
    };
  }

  // Keep profiles.role as student so educational access is preserved
  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      email,
      full_name: fullName,
      first_name: firstName,
      middle_name: middleName || null,
      last_name: lastName,
      phone,
      state_of_origin: stateOfOrigin,
      role: "student",
      status: "inactive",
    },
    { onConflict: "id" }
  );
  if (profileErr) {
    return { error: `Profile error: ${profileErr.message}` };
  }

  const { data: existingApp } = await admin
    .from("referral_profiles")
    .select("id, status, account_type")
    .eq("user_id", userId)
    .maybeSingle();

  if (existingApp) {
    if (existingApp.status === "pending") {
      return { success: true, error: undefined };
    }
    if (existingApp.status === "active" && existingApp.account_type === "agent") {
      return { error: "You already have an active agent profile. Sign in to continue." };
    }
    // Upgrade existing student referral row to agent application
    const { error: upErr } = await admin
      .from("referral_profiles")
      .update({
        account_type: "agent",
        status: "pending",
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        state: stateOfOrigin,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
    if (upErr) return { error: upErr.message };
  } else {
    let code = generateReferralCode(userId);
    let lastErr = "";
    for (let i = 0; i < 5; i++) {
      const { error: rpErr } = await admin.from("referral_profiles").insert({
        user_id: userId,
        account_type: "agent",
        status: "pending",
        first_name: firstName,
        middle_name: middleName || null,
        last_name: lastName,
        state: stateOfOrigin,
        referral_code: code,
      });
      if (!rpErr) {
        lastErr = "";
        break;
      }
      lastErr = rpErr.message;
      code = generateReferralCode(userId + String(i) + Date.now());
    }
    if (lastErr) return { error: lastErr };
  }

  // Client navigates; avoid relying only on redirect throw from server actions
  return { success: true };
}

/** Logged-in student applies to become an agent (no second Auth account). */
export async function applyAsAgent(formData: FormData): Promise<AuthResult> {
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const stateOfOrigin = String(formData.get("state") || "").trim();
  if (!firstName || !lastName || !stateOfOrigin) {
    return { error: "First name, last name and state of origin are required." };
  }

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen) {
    return { error: "Independent agent registration is currently closed." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in first." };

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { error: "Server configuration error (service role). Contact support." };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role === "admin") {
    return { error: "Admin accounts cannot apply as agents." };
  }

  const { error: stateErr } = await admin
    .from("profiles")
    .update({ state_of_origin: stateOfOrigin })
    .eq("id", user.id);
  if (stateErr) return { error: `Profile update error: ${stateErr.message}` };

  const agentDetails = {
    first_name: firstName,
    middle_name: middleName || null,
    last_name: lastName,
    state: stateOfOrigin,
  };

  const { data: existing } = await admin
    .from("referral_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing) {
    if (existing.status === "pending") {
      return { error: "Your agent application is already pending review." };
    }
    if (existing.status === "active" && existing.account_type === "agent") {
      return { error: "You are already an approved agent." };
    }
    if (existing.status === "suspended") {
      return { error: "Your agent account is suspended. Contact support." };
    }
    const { error: upErr } = await admin
      .from("referral_profiles")
      .update({
        ...agentDetails,
        account_type: "agent",
        status: "pending",
        updated_at: new Date().toISOString(),
        review_note: null,
        reviewed_at: null,
        reviewed_by: null,
      })
      .eq("user_id", user.id);
    if (upErr) return { error: upErr.message };
    return { success: true };
  }

  let code = generateReferralCode(user.id);
  let lastErr = "";
  for (let i = 0; i < 5; i++) {
    const { error: rpErr } = await admin.from("referral_profiles").insert({
      user_id: user.id,
      ...agentDetails,
      account_type: "agent",
      status: "pending",
      referral_code: code,
    });
    if (!rpErr) {
      lastErr = "";
      break;
    }
    lastErr = rpErr.message;
    code = generateReferralCode(user.id + String(i) + Date.now());
  }
  if (lastErr) return { error: lastErr };
  return { success: true };
}

export async function signInStudent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { error: GENERIC_AUTH_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { error: GENERIC_AUTH_ERROR };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profile?.role === "admin") {
    await supabase.auth.signOut();
    return { error: GENERIC_AUTH_ERROR };
  }
  if (profile?.role && profile.role !== "student" && profile.role !== "agent") {
    await supabase.auth.signOut();
    return { error: GENERIC_AUTH_ERROR };
  }
  // Student-agent dual-role accounts always enter the Student Dashboard first.
  // A separately configured agent-only profile enters the Agent Dashboard.
  if (profile?.role === "agent") {
    const admin = createAdminClient();
    const { data: agentProfile } = await admin
      .from("referral_profiles")
      .select("status, account_type")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (agentProfile?.account_type === "agent" && agentProfile.status === "active") {
      redirect("/agent/dashboard");
    }
    await supabase.auth.signOut();
    return { error: GENERIC_AUTH_ERROR };
  }
  return {
    success: true,
    userId: data.user.id,
    fullName: String(data.user.user_metadata?.full_name || data.user.email || "Student"),
    email: data.user.email || email,
  };
}

export async function signInAdmin(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { error: GENERIC_AUTH_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { error: GENERIC_AUTH_ERROR };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: GENERIC_AUTH_ERROR };
  }

  redirect("/admin/dashboard");
}

export async function requestPasswordReset(
  formData: FormData
): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  if (!email) {
    return { error: "Enter your email address." };
  }

  const supabase = await createClient();
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    "";
  const base = origin
    ? origin.startsWith("http")
      ? origin
      : `https://${origin}`
    : undefined;

  // Always succeed-looking for privacy (Supabase still rate-limits)
  // Must go through /auth/callback so the recovery code becomes a session
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: base
      ? `${base}/auth/callback?next=/reset-password`
      : undefined,
  });

  return { success: true };
}

export async function updatePassword(
  formData: FormData
): Promise<AuthResult> {
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirmPassword") || "");

  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (password !== confirm) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  await supabase.auth.signOut();
  redirect("/login");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function signOutAdmin(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
