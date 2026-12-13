"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAdmins } from "@/lib/notifications/admin";
import {
  attributeReferralOnSignup,
  ensureStudentReferralProfile,
  validateReferralCodeForSignup,
} from "@/lib/actions/referral/core";
import { generateReferralCode } from "@/lib/data/referral/codes";
import { getReferralSettings } from "@/lib/data/referral/settings";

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
  const referralValidation = await validateReferralCodeForSignup(referralCode);
  if (!referralValidation.valid) return { error: referralValidation.error };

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
      await notifyAdmins({ title: "New student registration", body: `${fullName} created an ExamBridge student account.`, actionUrl: "/admin/users", eventKey: `registration:${userId}` });
    } catch (e) {
      console.error("post-signup referral", e);
      if (referralCode) {
        return { error: "Your account was created, but we could not save the referral attribution. Please contact ExamBridge support with your registration email before subscribing." };
      }
    }
  }
  redirect("/dashboard");
}

const NIGERIAN_STATES = new Set([
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno",
  "Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo",
  "Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa",
  "Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba",
  "Yobe","Zamfara"
]);
const cleanPersonName = (v: string) => v.trim().replace(/\s+/g, " ");
const validPersonName = (v: string, optional = false) =>
  (optional && !v) || (v.length <= 80 && /^[\p{L}]+(?:[ '\-][\p{L}]+)*$/u.test(v));
const validPhone = (v: string) => /^\+?[0-9][0-9\s\-()]{7,18}$/.test(v);

export async function signUpAgent(formData: FormData): Promise<AuthResult> {
  const firstName = cleanPersonName(String(formData.get("firstName") || ""));
  const middleName = cleanPersonName(String(formData.get("middleName") || ""));
  const lastName = cleanPersonName(String(formData.get("lastName") || ""));
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const phone = String(formData.get("phone") || "").trim();
  const state = String(formData.get("state") || "").trim();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");
  if (!validPersonName(firstName) || !validPersonName(lastName) || !validPersonName(middleName, true))
    return { error: "Enter valid first, middle (if applicable) and last names." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (!validPhone(phone)) return { error: "Enter a valid phone number, including country code if applicable." };
  if (!NIGERIAN_STATES.has(state)) return { error: "Select a valid Nigerian state or the FCT." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { error: "Passwords do not match." };

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen)
    return { error: "Independent agent registration is currently closed." };

  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  const supabase = await createClient();
  const { data: signData, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, first_name: firstName, middle_name: middleName || null,
      last_name: lastName, phone, state_of_origin: state, account_type: "student" } },
  });
  if (error) {
    const msg = error.message.toLowerCase();
    return { error: msg.includes("already") || msg.includes("registered")
      ? "This email is already registered. Sign in and apply as an agent from your student account."
      : error.message };
  }
  const userId = signData.user?.id;
  if (!userId) return { success: true };

  let admin;
  try { admin = createAdminClient(); }
  catch { return { error: "Server configuration is incomplete. Contact support; do not register again with another email." }; }

  const { error: profileErr } = await admin.from("profiles").upsert({
    id: userId, email, full_name: fullName, phone, role: "student", status: "inactive",
    state_of_origin: state,
  }, { onConflict: "id" });
  if (profileErr) return { error: `Account profile could not be saved: ${profileErr.message}` };

  const code = generateReferralCode(userId + Date.now().toString());
  const { error: agentErr } = await admin.from("referral_profiles").upsert({
    user_id: userId, account_type: "agent", status: "pending", referral_code: code,
    first_name: firstName, middle_name: middleName || null, last_name: lastName,
    state, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (agentErr) return { error: `Agent application could not be saved: ${agentErr.message}` };
  await notifyAdmins({ title: "New agent application", body: `${fullName} submitted an agent application.`, actionUrl: "/admin/referrals?status=pending", eventKey: `agent_application:${userId}` });

  if (signData.session) return { success: true };
  return { success: true };
}

/** Existing authenticated student applies with the same Supabase Auth user ID. */
export async function applyAsAgent(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in first." };
  const firstName = cleanPersonName(String(formData.get("firstName") || user.user_metadata?.first_name || ""));
  const middleName = cleanPersonName(String(formData.get("middleName") || user.user_metadata?.middle_name || ""));
  const lastName = cleanPersonName(String(formData.get("lastName") || user.user_metadata?.last_name || ""));
  const state = String(formData.get("state") || user.user_metadata?.state_of_origin || "").trim();
  if (!validPersonName(firstName) || !validPersonName(lastName) || !validPersonName(middleName, true))
    return { error: "Please provide your first and last names." };
  if (!NIGERIAN_STATES.has(state)) return { error: "Select your state or the FCT." };
  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.agentsEnabled || !settings.agentApplicationsOpen)
    return { error: "Agent applications are currently closed." };
  let admin;
  try { admin = createAdminClient(); } catch { return { error: "Server configuration error. Contact support." }; }
  const { data: existing } = await admin.from("referral_profiles").select("status, account_type")
    .eq("user_id", user.id).maybeSingle();
  if (existing?.account_type === "agent" && ["pending","active","suspended"].includes(existing.status))
    return { error: existing.status === "pending" ? "Your application is already pending." : `Your agent account is ${existing.status}.` };
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  const values = { user_id: user.id, account_type: "agent", status: "pending",
    referral_code: generateReferralCode(user.id + Date.now().toString()),
    first_name: firstName, middle_name: middleName || null, last_name: lastName, state,
    updated_at: new Date().toISOString(), reviewed_by: null, reviewed_at: null, review_note: null };
  const { error } = await admin.from("referral_profiles").upsert(values, { onConflict: "user_id" });
  if (error) return { error: error.message };
  await admin.from("profiles").update({ full_name: fullName, state_of_origin: state }).eq("id", user.id);
  await notifyAdmins({ title: "New agent application", body: `${fullName} submitted an agent application.`, actionUrl: "/admin/referrals?status=pending", eventKey: `agent_application:${user.id}` });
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
  const { data: agentMembership } = await supabase
    .from("referral_profiles").select("account_type,status").eq("user_id", data.user.id).maybeSingle();
  if (agentMembership?.account_type === "agent" && agentMembership.status === "active") {
    // Student accounts always start in the learning workspace; agent-only accounts
    // are identified by the absence of an active student profile/subscription below.
    const { data: studentProfile } = await supabase.from("profiles")
      .select("role,status").eq("id", data.user.id).maybeSingle();
    if (studentProfile?.role !== "student" || studentProfile.status !== "active") {
      redirect("/agent/dashboard");
    }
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
