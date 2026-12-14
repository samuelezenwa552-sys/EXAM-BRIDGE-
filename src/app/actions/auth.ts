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
import { attachSubjectsForUser } from "@/lib/data/student/mySubjects";

export type AuthResult = { error?: string; success?: boolean };

const GENERIC_AUTH_ERROR = "Invalid email or password.";

export async function signUpStudent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const stateOfOrigin = String(formData.get("stateOfOrigin") || "").trim();

  if (!email || !password || !fullName) {
    return { error: "Name, email and password are required." };
  }
  if (!stateOfOrigin) {
    return { error: "State of origin is required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const referralCode = String(formData.get("ref") || formData.get("referralCode") || "").trim();
  const subjectIds = formData.getAll("subjectIds").map((value) => String(value)).filter(Boolean);
  if (!subjectIds.length) return { error: "Please select at least one subject." };

  const supabase = await createClient();
  const { data: signData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
        state_of_origin: stateOfOrigin,
        account_type: "student",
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
    const subjectResult = await attachSubjectsForUser(userId, subjectIds);
    if (subjectResult.error) console.error("post-signup subject selection", subjectResult.error);
  }
  redirect("/dashboard");
}

export async function signUpAgent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const bankName = String(formData.get("bankName") || "").trim();
  const accountNumber = String(formData.get("accountNumber") || "").trim();
  const accountName = String(formData.get("accountName") || "").trim();

  if (!email || !password || !fullName) {
    return { error: "Name, email and password are required." };
  }
  if (!bankName || !accountNumber || !accountName) {
    return { error: "Bank name, account number and account name are required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen) {
    return { error: "This offer is no longer available for now. Please check back later." };
  }

  const supabase = await createClient();
  // Agent-only registration has the agent role. Existing students who apply from their profile keep the student role.
  const { data: signData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
        account_type: "agent",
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
        "Agent account created. Confirm your email if required, then sign in to continue.",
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

  // Agent-only registrations use the agent role; student users who apply from their profile retain student access.
  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      email,
      full_name: fullName,
      phone,
      role: "agent",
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
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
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
        referral_code: code,
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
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
  const bankName = String(formData.get("bankName") || "").trim();
  const accountNumber = String(formData.get("accountNumber") || "").trim();
  const accountName = String(formData.get("accountName") || "").trim();
  if (!bankName || !accountNumber || !accountName) {
    return { error: "Bank name, account number and account name are required." };
  }

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen) {
    return { error: "This offer is no longer available for now. Please check back later." };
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
        account_type: "agent",
        status: "pending",
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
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
      account_type: "agent",
      status: "pending",
      referral_code: code,
      bank_name: bankName,
      account_number: accountNumber,
      account_name: accountName,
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
    .select("role, status, subscription_expires_at")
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
  // Agent-only accounts enter the agent portal; dual-role student-agents default to student home.
  if (profile?.role === "agent") {
    const subscriptionActive =
      profile.status === "active" &&
      profile.subscription_expires_at &&
      new Date(profile.subscription_expires_at) > new Date();
    redirect(subscriptionActive ? "/dashboard" : "/agent/dashboard");
  }
  redirect("/dashboard");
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
