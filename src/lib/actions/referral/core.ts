"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateReferralCode, referralLink } from "@/lib/data/referral/codes";
import {
  getReferralSettings,
  nairaToKobo,
} from "@/lib/data/referral/settings";

function adminOrUser() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

/** Ensure a student has a referral_profiles row (lazy create). */
export async function ensureStudentReferralProfile(userId: string) {
  const admin = adminOrUser() || (await createClient());
  const { data: existing } = await admin
    .from("referral_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return existing;

  const settings = await getReferralSettings();
  if (!settings.enabled || !settings.studentsEnabled) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateReferralCode(userId + String(attempt) + Date.now());
    const { data, error } = await admin
      .from("referral_profiles")
      .insert({
        user_id: userId,
        account_type: "student",
        status: "active",
        referral_code: code,
      })
      .select("*")
      .single();
    if (!error && data) return data;
    if (error && !error.message.toLowerCase().includes("duplicate")) {
      console.error("ensureStudentReferralProfile", error.message);
      return null;
    }
  }
  return null;
}

export async function getMyReferralDashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };

  let profile = (
    await supabase
      .from("referral_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
  ).data;

  if (!profile) {
    profile = await ensureStudentReferralProfile(user.id);
  }
  if (!profile) return { error: "Referral programme unavailable" as const };

  const { data: referrals } = await supabase
    .from("referrals")
    .select("id, referred_user_id, status, created_at, referral_code")
    .eq("referrer_user_id", user.id)
    .order("created_at", { ascending: false });

  const { data: commissions } = await supabase
    .from("referral_commissions")
    .select("*")
    .eq("referrer_user_id", user.id)
    .order("created_at", { ascending: false });

  const { data: payouts } = await supabase
    .from("referral_payouts")
    .select("*")
    .eq("recipient_user_id", user.id)
    .order("created_at", { ascending: false });

  const { data: withdrawals } = await supabase
    .from("referral_withdrawal_requests")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const unpaid = (commissions || []).filter((c) => c.status === "unpaid");
  const reserved = (commissions || []).filter((c) => c.status === "reserved");
  const paid = (commissions || []).filter((c) => c.status === "paid");
  const unpaidKobo = unpaid.reduce((s, c) => s + Number(c.amount_kobo || 0), 0);
  const paidKobo = paid.reduce((s, c) => s + Number(c.amount_kobo || 0), 0);
  const earnedKobo = unpaidKobo + paidKobo + reserved.reduce((s, c) => s + Number(c.amount_kobo || 0), 0);

  const settings = await getReferralSettings();

  return {
    profile,
    code: profile.referral_code as string,
    link: referralLink(profile.referral_code as string),
    referrals: referrals || [],
    commissions: commissions || [],
    payouts: payouts || [],
    withdrawals: withdrawals || [],
    stats: {
      totalReferred: (referrals || []).length,
      successful: (commissions || []).length,
      pendingSubs: (referrals || []).filter((r) => r.status === "registered").length,
      unpaidKobo,
      paidKobo,
      earnedKobo,
      reservedKobo: reserved.reduce((s, c) => s + Number(c.amount_kobo || 0), 0),
      pendingWithdrawals: (withdrawals || []).filter((w) => ["requested", "pending", "approved"].includes(String(w.status))).length,
      awaitingCommissionStudents: unpaid.length,
    },
    settings,
  };
}

/** Agents cannot edit active bank details directly — submit a change request. */
export async function requestBankDetailChange(input: {
  bankName: string;
  accountNumber: string;
  accountName: string;
  reason?: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const bankName = input.bankName.trim();
  const accountNumber = input.accountNumber.trim();
  const accountName = input.accountName.trim();
  const reason = (input.reason || "").trim();
  if (!bankName || !accountNumber || !accountName) {
    return { error: "All bank fields are required" };
  }

  const { data: profile } = await supabase
    .from("referral_profiles")
    .select("status, account_type")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile || profile.account_type !== "agent") {
    return { error: "Only agents can request bank detail changes" };
  }
  if (profile.status !== "active") {
    return { error: "Agent account must be active to change bank details" };
  }

  const { data: pending } = await supabase
    .from("referral_bank_change_requests")
    .select("id")
    .eq("user_id", user.id)
    .eq("status", "pending")
    .maybeSingle();
  if (pending) return { error: "You already have a pending bank change request" };

  const { error } = await supabase.from("referral_bank_change_requests").insert({
    user_id: user.id,
    proposed_bank_name: bankName,
    proposed_account_number: accountNumber,
    proposed_account_name: accountName,
    reason: reason || null,
    status: "pending",
  });
  if (error) return { error: error.message };
  return { success: true as const };
}

/** @deprecated Use requestBankDetailChange — direct bank updates are blocked by RLS. */
export async function updateMyBankDetails(input: {
  bankName: string;
  accountNumber: string;
  accountName: string;
}) {
  return requestBankDetailChange(input);
}

export async function requestWithdrawal(note?: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const dash = await getMyReferralDashboard();
  if ("error" in dash) return { error: dash.error };
  const settings = dash.settings;
  if (settings.minWithdrawalEnabled && dash.stats.unpaidKobo < nairaToKobo(settings.minWithdrawalNaira)) {
    return {
      error: `Minimum withdrawal is ₦${settings.minWithdrawalNaira}`,
    };
  }
  if (
    settings.minReferralsEnabled &&
    dash.stats.successful < settings.minReferralsCount
  ) {
    return {
      error: `You need at least ${settings.minReferralsCount} successful referrals`,
    };
  }
  if (dash.stats.unpaidKobo <= 0) return { error: "No unpaid balance" };
  if (dash.profile.status !== "active") {
    return { error: "Only approved active agents/referrers can request withdrawals" };
  }

  const { error } = await supabase.from("referral_withdrawal_requests").insert({
    user_id: user.id,
    amount_kobo: dash.stats.unpaidKobo,
    status: "requested",
    note: note || null,
  });
  if (error) return { error: error.message };
  return { success: true as const };
}

/**
 * Attribute a new student registration to a referral code (server-side).
 * Idempotent on referred_user_id unique constraint.
 */
export async function attributeReferralOnSignup(
  referredUserId: string,
  referralCode: string | null | undefined
) {
  if (!referralCode || !referralCode.trim()) return;
  const code = referralCode.trim().toUpperCase();
  const admin = adminOrUser();
  if (!admin) return;

  const { data: refProfile, error: lookupError } = await admin
    .from("referral_profiles")
    .select("user_id, status, account_type, referral_code")
    .eq("referral_code", code)
    .maybeSingle();

  if (lookupError) {
    console.error("Referral code lookup failed", lookupError.message);
    return;
  }
  if (!refProfile || refProfile.status !== "active") return;
  if (refProfile.user_id === referredUserId) return;

  const settings = await getReferralSettings();
  if (!settings.enabled) return;

  const { error: insertError } = await admin.from("referrals").upsert({
    referrer_user_id: refProfile.user_id,
    referred_user_id: referredUserId,
    referral_code: code,
    status: "registered",
  }, { onConflict: "referred_user_id", ignoreDuplicates: true });
  if (insertError) console.error("Referral attribution failed", insertError.message);
}

/**
 * Credit commission after first approved subscription payment.
 * Idempotent via unique(payment_id) and unique(referred_user_id).
 */
export async function creditCommissionForApprovedPayment(payment: {
  id: string;
  student_id: string;
}) {
  const admin = adminOrUser();
  if (!admin) return { credited: false, reason: "no_admin_client" };

  const settings = await getReferralSettings();
  if (!settings.enabled) return { credited: false, reason: "disabled" };

  const amountKobo = nairaToKobo(settings.commissionNaira);
  if (amountKobo <= 0) return { credited: false, reason: "zero_amount" };

  const { data: referral } = await admin
    .from("referrals")
    .select("id, referrer_user_id")
    .eq("referred_user_id", payment.student_id)
    .maybeSingle();

  if (!referral) return { credited: false, reason: "no_referral" };

  // Referrer must still be active
  const { data: refProf } = await admin
    .from("referral_profiles")
    .select("status")
    .eq("user_id", referral.referrer_user_id)
    .maybeSingle();
  if (!refProf || refProf.status !== "active") {
    return { credited: false, reason: "referrer_inactive" };
  }

  const { data: inserted, error } = await admin
    .from("referral_commissions")
    .insert({
      referrer_user_id: referral.referrer_user_id,
      referred_user_id: payment.student_id,
      payment_id: payment.id,
      referral_id: referral.id,
      amount_kobo: amountKobo,
      status: "unpaid",
    })
    .select("id")
    .maybeSingle();

  if (error) {
    // Duplicate = already credited
    if (error.code === "23505" || error.message.toLowerCase().includes("duplicate")) {
      return { credited: false, reason: "already_credited" };
    }
    console.error("creditCommission", error.message);
    return { credited: false, reason: error.message };
  }

  await admin
    .from("referrals")
    .update({ status: "subscribed" })
    .eq("id", referral.id);

  await admin.from("notifications").insert({
    student_id: referral.referrer_user_id,
    title: "Referral commission earned",
    body: `You earned ₦${settings.commissionNaira} for a successful student subscription.`,
    read: false,
  });

  await admin.from("referral_audit_logs").insert({
    actor_id: null,
    action: "commission_credited",
    entity_type: "referral_commission",
    entity_id: inserted?.id,
    meta: { payment_id: payment.id, amount_kobo: amountKobo },
  });

  return { credited: true as const, commissionId: inserted?.id };
}


/** Create a short-lived receipt URL for the signed-in payout recipient only. */
export async function getMyPayoutReceiptUrl(payoutId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" as const };
  const admin = adminOrUser();
  if (!admin) return { error: "Receipt service unavailable" as const };
  const { data: payout, error } = await admin.from("referral_payouts")
    .select("recipient_user_id, receipt_path, status").eq("id", payoutId).maybeSingle();
  if (error || !payout) return { error: "Payout not found" as const };
  if (payout.recipient_user_id !== user.id) return { error: "Not authorised" as const };
  if (!payout.receipt_path) return { error: "No receipt uploaded yet" as const };
  const { data, error: signError } = await admin.storage.from("referral-receipts")
    .createSignedUrl(payout.receipt_path, 300);
  if (signError || !data?.signedUrl) return { error: signError?.message || "Could not open receipt" as const };
  return { url: data.signedUrl };
}
