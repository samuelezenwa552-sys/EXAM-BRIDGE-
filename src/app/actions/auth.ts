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
import { notifyAdmins } from "@/lib/notifications/admin";

export type AuthResult = {
  error?: string;
  success?: boolean;
  requiresEmailConfirmation?: boolean;
  email?: string;
};

const GENERIC_AUTH_ERROR = "Invalid email or password.";
const EMAIL_NOT_CONFIRMED_ERROR =
  "Your email address has not been verified yet. Please check your inbox for the confirmation link, then log in.";

function getSiteBase(): string | undefined {
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NEXT_PUBLIC_VERCEL_URL
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`
      : "") ||
    "";
  const base = origin
    ? origin.startsWith("http")
      ? origin
      : `https://${origin}`
    : "";
  return base ? base.replace(/\/$/, "") : undefined;
}

function authCallbackUrl(next: string): string | undefined {
  const base = getSiteBase();
  if (!base) return undefined;
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return `${base}/auth/callback?next=${encodeURIComponent(safeNext)}`;
}

function isEmailNotConfirmedError(message?: string): boolean {
  const m = (message || "").toLowerCase();
  return (
    m.includes("email not confirmed") ||
    m.includes("email_not_confirmed") ||
    m.includes("not confirmed")
  );
}

export async function signUpStudent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const fullName = [firstName, middleName.trim(), lastName].filter(Boolean).join(" ");
  const phone = String(formData.get("phone") || "").trim();
  const stateOfOrigin = String(formData.get("stateOfOrigin") || "").trim();

  if (!email || !password || !firstName || !lastName) {
    return { error: "Name, email and password are required." };
  }
  if (!stateOfOrigin) {
    return { error: "State of origin is required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const referralCode = String(
    formData.get("ref") || formData.get("referralCode") || ""
  ).trim();
  const subjectIds = formData
    .getAll("subjectIds")
    .map((value) => String(value))
    .filter(Boolean);
  if (!subjectIds.length) return { error: "Please select at least one subject." };

  const supabase = await createClient();
  const { data: signData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: authCallbackUrl("/dashboard"),
      data: {
        full_name: fullName,
        first_name: firstName || null,
        middle_name: middleName || null,
        last_name: lastName || null,
        phone,
        state_of_origin: stateOfOrigin,
        account_type: "student",
      },
    },
  });

  if (error) return { error: error.message };

  const userId = signData.user?.id;
  if (userId) {
    await notifyAdmins({
      title: "New student registration",
      body: `${fullName} registered for an ExamBridge student account.`,
      actionUrl: "/admin/users",
      eventKey: "student_registered",
    });
    try {
      await attributeReferralOnSignup(userId, referralCode || null);
      await ensureStudentReferralProfile(userId);
    } catch (e) {
      console.error("post-signup referral", e);
    }
    const subjectResult = await attachSubjectsForUser(userId, subjectIds);
    if (subjectResult.error)
      console.error("post-signup subject selection", subjectResult.error);
    // Persist structured names alongside full_name for the profile pages.
    // Best-effort: a schema/trigger gap must not block registration.
    try {
      const admin = createAdminClient();
      const { error: nameErr } = await admin
        .from("profiles")
        .update({
          first_name: firstName || null,
          middle_name: middleName || null,
          last_name: lastName || null,
          state_of_origin: stateOfOrigin || null,
        })
        .eq("id", userId);
      if (nameErr) console.error("post-signup structured name save", nameErr.message);
    } catch (e) {
      console.error("post-signup structured name save", e);
    }
  }

  // When Supabase "Confirm email" is enabled, sign-up does not create an
  // authenticated session until the email link is opened. Do not redirect
  // unverified users into protected areas.
  const hasSession = Boolean(signData.session);
  const isConfirmed = Boolean(signData.user?.email_confirmed_at);
  if (!hasSession && !isConfirmed) {
    return { success: true, requiresEmailConfirmation: true, email };
  }

  redirect("/dashboard");
}

export async function signUpAgent(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const firstName = String(formData.get("firstName") || "").trim();
  const middleName = String(formData.get("middleName") || "").trim();
  const lastName = String(formData.get("lastName") || "").trim();
  const fullName = [firstName, middleName.trim(), lastName].filter(Boolean).join(" ");
  const phone = String(formData.get("phone") || "").trim();
  const stateOfOrigin = String(formData.get("stateOfOrigin") || "").trim();
  if (!email || !password || !firstName || !lastName) {
    return { error: "Name, email and password are required." };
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
      emailRedirectTo: authCallbackUrl("/agent/dashboard"),
      data: {
        full_name: fullName,
        first_name: firstName || null,
        middle_name: middleName || null,
        last_name: lastName || null,
        phone,
        state_of_origin: stateOfOrigin,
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
      requiresEmailConfirmation: true,
      email,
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
      first_name: firstName || null,
      middle_name: middleName || null,
      last_name: lastName || null,
      phone,
      state_of_origin: stateOfOrigin,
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
      // continue to confirmation-aware return below
    } else if (existingApp.status === "active" && existingApp.account_type === "agent") {
      return { error: "You already have an active agent profile. Sign in to continue." };
    } else {
      // Upgrade existing student referral row to agent application
      const { error: upErr } = await admin
        .from("referral_profiles")
        .update({
          account_type: "agent",
          status: "pending",
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId);
      if (upErr) return { error: upErr.message };
    }
  } else {
    let code = generateReferralCode(userId);
    let lastErr = "";
    for (let i = 0; i < 5; i++) {
      const { error: rpErr } = await admin.from("referral_profiles").insert({
        user_id: userId,
        account_type: "agent",
        status: "pending",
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

  // Persist structured names/state on the referral profile used by the
  // agent Account Details page. A failure here must not block registration.
  {
    const { error: nameErr } = await admin
      .from("referral_profiles")
      .update({
        first_name: firstName || null,
        middle_name: middleName || null,
        last_name: lastName || null,
        state: stateOfOrigin || null,
      })
      .eq("user_id", userId);
    if (nameErr) console.error("agent structured name save", nameErr.message);
  }
  await notifyAdmins({
    title: "New agent application",
    body: `${fullName} applied to join the ExamBridge Partner Programme.`,
    actionUrl: "/admin/referrals",
    eventKey: "agent_application_submitted",
  });

  const hasSession = Boolean(signData.session);
  const isConfirmed = Boolean(signData.user?.email_confirmed_at);
  if (!hasSession && !isConfirmed) {
    return { success: true, requiresEmailConfirmation: true, email };
  }
  return { success: true };
}

/** Logged-in student applies to become an agent (no second Auth account). */
export async function applyAsAgent(formData: FormData): Promise<AuthResult> {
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
        updated_at: new Date().toISOString(),
        review_note: null,
        reviewed_at: null,
        reviewed_by: null,
      })
      .eq("user_id", user.id);
    if (upErr) return { error: upErr.message };
    await notifyAdmins({ title: "New agent application", body: "An existing student applied to become an agent.", actionUrl: "/admin/referrals", eventKey: "agent_application_submitted" });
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
    });
    if (!rpErr) {
      lastErr = "";
      break;
    }
    lastErr = rpErr.message;
    code = generateReferralCode(user.id + String(i) + Date.now());
  }
  if (lastErr) return { error: lastErr };
  await notifyAdmins({ title: "New agent application", body: "An existing student applied to become an agent.", actionUrl: "/admin/referrals", eventKey: "agent_application_submitted" });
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
  if (error) {
    if (isEmailNotConfirmedError(error.message)) {
      return {
        error: EMAIL_NOT_CONFIRMED_ERROR,
        requiresEmailConfirmation: true,
        email,
      };
    }
    return { error: GENERIC_AUTH_ERROR };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status, subscription_expires_at")
    .eq("id", data.user.id)
    .single();

  // Defensive server-side check: never allow an unverified account into
  // protected student areas even if a session exists.
  if (!data.user.email_confirmed_at) {
    await supabase.auth.signOut();
    return {
      error: EMAIL_NOT_CONFIRMED_ERROR,
      requiresEmailConfirmation: true,
      email,
    };
  }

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
  if (error) {
    if (isEmailNotConfirmedError(error.message)) {
      return {
        error: EMAIL_NOT_CONFIRMED_ERROR,
        requiresEmailConfirmation: true,
        email,
      };
    }
    return { error: GENERIC_AUTH_ERROR };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (!data.user.email_confirmed_at) {
    await supabase.auth.signOut();
    return {
      error: EMAIL_NOT_CONFIRMED_ERROR,
      requiresEmailConfirmation: true,
      email,
    };
  }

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
  const redirectTo = authCallbackUrl("/reset-password");

  // Always succeed-looking for privacy (Supabase still rate-limits)
  // Must go through /auth/callback so the recovery code becomes a session
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) {
    // Do not reveal account existence. Surface only obvious rate-limit issues.
    const msg = (error.message || "").toLowerCase();
    if (msg.includes("rate") || msg.includes("limit") || msg.includes("too many")) {
      return {
        error:
          "Too many reset requests. Please wait a little while before trying again.",
      };
    }
  }

  return { success: true };
}

export async function resendSignupConfirmation(
  formData: FormData
): Promise<AuthResult> {
  const email = String(formData.get("email") || "").trim();
  // Explicit account type hint from trusted UI callers (validated allowlist).
  // Do NOT trust arbitrary destinations from user input.
  const accountTypeRaw = String(formData.get("accountType") || "").trim().toLowerCase();
  const allowedAccountTypes = new Set(["student", "agent", "admin"]);
  const accountType = allowedAccountTypes.has(accountTypeRaw) ? accountTypeRaw : "";

  if (!email) {
    return { error: "Enter your email address first." };
  }

  // Determine safe destination. Prefer explicit validated account type.
  // If not provided, resolve server-side from profile role (no untrusted destination).
  let next = "/dashboard";
  if (accountType === "agent") {
    next = "/agent/dashboard";
  } else if (accountType === "admin") {
    next = "/admin/dashboard";
  } else if (accountType === "student") {
    next = "/dashboard";
  } else {
    try {
      const admin = createAdminClient();
      const { data: profile } = await admin
        .from("profiles")
        .select("role")
        .eq("email", email)
        .maybeSingle();
      if (profile?.role === "agent") next = "/agent/dashboard";
      else if (profile?.role === "admin") next = "/admin/dashboard";
      else next = "/dashboard";
    } catch {
      next = "/dashboard";
    }
  }

  const supabase = await createClient();
  const emailRedirectTo = authCallbackUrl(next);
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo },
  });

  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (msg.includes("rate") || msg.includes("limit") || msg.includes("too many")) {
      return {
        error:
          "Too many confirmation requests. Please wait a few minutes before trying again.",
      };
    }
    // Keep response generic to avoid account enumeration.
    return {
      success: true,
      email,
    };
  }

  return { success: true, email };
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
