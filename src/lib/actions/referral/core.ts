"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAdmins } from "@/lib/notifications/admin";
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

  const { data: referralRows, error: referralsError } = await supabase
    .from("referrals")
    .select("id, referred_user_id, status, created_at, referral_code")
    .eq("referrer_user_id", user.id)
    .order("created_at", { ascending: false });

  if (referralsError) {
    console.error("getMyReferralDashboard referrals", referralsError.message);
    return { error: "Could not load referred students" as const };
  }

  // Fetch profiles separately to avoid relying on PostgREST embedded relationships.
  const referralUserIds = [...new Set((referralRows || []).map((r) => r.referred_user_id).filter(Boolean))];
  const profileDb = adminOrUser() || supabase;
  const { data: studentProfiles, error: studentProfilesError } = referralUserIds.length
    ? await profileDb.from("profiles").select("id, full_name, email").in("id", referralUserIds)
    : { data: [], error: null };

  if (studentProfilesError) {
    console.error("getMyReferralDashboard student profiles", studentProfilesError.message);
    return { error: "Could not load referred student profiles" as const };
  }

  const studentProfileMap = new Map(
    (studentProfiles || []).map((student) => [String(student.id), student])
  );
  const referrals = (referralRows || []).map((referral) => ({
    ...referral,
    student: studentProfileMap.get(String(referral.referred_user_id)) || null,
  }));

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
      paidStudents: new Set(paid.map((c) => c.referred_user_id)).size,
      awaitingPaymentStudents: new Set(unpaid.map((c) => c.referred_user_id)).size,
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

  // The database intentionally blocks direct client inserts through a restrictive
  // RLS policy. Use the authenticated SECURITY DEFINER RPC, which validates the
  // agent, balance and withdrawal rules atomically on the database.
  const { data: requestId, error } = await supabase.rpc("request_agent_withdrawal", {
    p_note: note || null,
  });
  if (error) return { error: error.message };
  if (!requestId) return { error: "The withdrawal request could not be created. Please try again." };
  const displayName = dash.profile.first_name || "An agent";
  await notifyAdmins({
    title: "Agent withdrawal request",
    body: `${displayName} requested withdrawal of ₦${(dash.stats.unpaidKobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}.`,
    actionUrl: `/admin/referrals/${user.id}`,
    eventKey: `withdrawal:${String(requestId)}`,
  });
  return { success: true as const, requestId: String(requestId) };
}

export async function submitAgentBankChange(input: {bankName:string; accountNumber:string; accountName:string; reason?:string}) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return {error:"Not signed in"};
  const bankName=input.bankName.trim(), accountName=input.accountName.trim(), accountNumber=input.accountNumber.trim();
  if(!bankName||!accountName||!/^\d{10}$/.test(accountNumber)) return {error:"Enter a bank name, account name and valid 10-digit Nigerian account number."};
  const admin=adminOrUser();
  if(!admin) return {error:"Server configuration unavailable."};
  const {data:agent}=await admin.from("referral_profiles").select("status,account_type").eq("user_id",user.id).maybeSingle();
  if(!agent||agent.account_type!=="agent"||agent.status!=="active") return {error:"Only approved active agents can change bank details."};
  const {data:pending}=await admin.from("referral_bank_change_requests").select("id").eq("user_id",user.id).eq("status","pending").maybeSingle();
  if(pending) return {error:"You already have a pending bank-change request."};
  const {error}=await admin.from("referral_bank_change_requests").insert({user_id:user.id,proposed_bank_name:bankName,proposed_account_number:accountNumber,proposed_account_name:accountName,reason:input.reason?.trim()||null,status:"pending"});
  return error?{error:error.message}:{success:true as const};
}

export async function updateAgentPhone(phoneInput:string) {
  const phone=phoneInput.trim();
  if(!/^\+?[0-9][0-9\s\-()]{7,18}$/.test(phone)) return {error:"Enter a valid phone number."};
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return {error:"Not signed in"};
  const {error}=await supabase.from("profiles").update({phone}).eq("id",user.id);
  if(error) return {error:error.message};
  await supabase.auth.updateUser({data:{phone}});
  return {success:true as const};
}

export async function markAgentNotificationRead(id:string) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return {error:"Not signed in"};
  const {error}=await supabase.from("notifications").update({read:true}).eq("id",id).eq("student_id",user.id).or("audience.eq.agent,audience.is.null");
  return error?{error:error.message}:{success:true as const};
}

export async function validateReferralCodeForSignup(referralCode: string | null | undefined) {
  const code = (referralCode || "").trim().toUpperCase();
  if (!code) return { valid: true as const, code: null };
  const admin = adminOrUser();
  if (!admin) return { valid: false as const, error: "Referral validation is temporarily unavailable. Please try again." };
  const settings = await getReferralSettings();
  if (!settings.enabled) return { valid: false as const, error: "The referral programme is currently unavailable." };
  const { data, error } = await admin
    .from("referral_profiles")
    .select("user_id, account_type, status")
    .eq("referral_code", code)
    .maybeSingle();
  if (error) return { valid: false as const, error: `Could not validate referral code: ${error.message}` };
  const accountEnabled = data?.account_type === "agent" ? settings.agentsEnabled : data?.account_type === "student" ? settings.studentsEnabled : false;
  if (!data || data.status !== "active" || !accountEnabled) {
    return { valid: false as const, error: "That referral code is invalid, inactive or not currently enabled. Check the code with the person who referred you." };
  }
  return { valid: true as const, code };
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
    throw new Error("We could not verify your referral code. Please try again.");
  }
  if (!refProfile || refProfile.status !== "active") {
    throw new Error("The referral code is no longer valid. Please check it and try again.");
  }
  if (refProfile.user_id === referredUserId) {
    throw new Error("You cannot use your own referral code.");
  }

  const settings = await getReferralSettings();
  if (!settings.enabled) throw new Error("The referral programme is currently unavailable.");
  if ((refProfile.account_type === "agent" && !settings.agentsEnabled) ||
      (refProfile.account_type === "student" && !settings.studentsEnabled)) {
    throw new Error("This referral code is not currently enabled.");
  }

  const { error: insertError } = await admin.from("referrals").upsert({
    referrer_user_id: refProfile.user_id,
    referred_user_id: referredUserId,
    referral_code: code,
    status: "registered",
  }, { onConflict: "referred_user_id", ignoreDuplicates: true });
  if (insertError) {
    console.error("Referral attribution failed", insertError.message);
    if (insertError.code !== "23505") {
      throw new Error("We could not save your referral attribution. Please contact ExamBridge support before subscribing.");
    }
  }
}

/**
 * Credit commission after first approved subscription payment.
 * Idempotent via unique(payment_id); subsequent payments follow the admin setting.
 */
export async function creditCommissionForApprovedPayment(payment: {
  id: string;
  student_id: string;
}) {
  const admin = adminOrUser();
  if (!admin) return { credited: false, reason: "no_admin_client" };

  const settings = await getReferralSettings();
  if (!settings.enabled) return { credited: false, reason: "disabled" };

  const { count: approvedPaymentCount } = await admin.from("payments")
    .select("id", { count: "exact", head: true })
    .eq("student_id", payment.student_id).in("status", ["approved", "paid"]);
  const isSubsequent = (approvedPaymentCount || 0) > 1;
  if (isSubsequent && !settings.repeatSubscriptionCommissionEnabled) {
    return { credited: false, reason: "repeat_commission_disabled" };
  }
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
    .select("status, account_type")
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
      is_first_subscription: !isSubsequent,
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
    audience: refProf.account_type === "agent" ? "agent" : "student",
    action_url: refProf.account_type === "agent" ? "/agent/earnings" : "/referrals",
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
