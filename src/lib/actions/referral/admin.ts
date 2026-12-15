"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";
import { getReferralSettings } from "@/lib/data/referral/settings";

function adminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

async function audit(
  admin: ReturnType<typeof createAdminClient>,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  meta?: Record<string, unknown>
) {
  await admin.from("referral_audit_logs").insert({
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    meta: meta || null,
  });
}

export async function saveReferralSettings(formData: FormData) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const supabase = await createClient();
  const { data: oldRows } = await supabase.from("settings").select("key, value").like("key", "referral_%");
  const previous = new Map((oldRows || []).map((row: { key: string; value: string }) => [row.key, row.value]));

  const pairs: [string, string][] = [
    ["referral_enabled", formData.get("referral_enabled") === "on" ? "true" : "false"],
    [
      "referral_students_enabled",
      formData.get("referral_students_enabled") === "on" ? "true" : "false",
    ],
    [
      "referral_agents_enabled",
      formData.get("referral_agents_enabled") === "on" ? "true" : "false",
    ],
    [
      "referral_agent_applications_open",
      formData.get("referral_agent_applications_open") === "on" ? "true" : "false",
    ],
    [
      "referral_commission_naira",
      String(Math.max(0, Number(formData.get("referral_commission_naira") || 500))),
    ],
    [
      "referral_min_withdrawal_enabled",
      formData.get("referral_min_withdrawal_enabled") === "on" ? "true" : "false",
    ],
    [
      "referral_min_withdrawal_naira",
      String(Math.max(0, Number(formData.get("referral_min_withdrawal_naira") || 0))),
    ],
    [
      "referral_min_referrals_enabled",
      formData.get("referral_min_referrals_enabled") === "on" ? "true" : "false",
    ],
    [
      "referral_min_referrals_count",
      String(Math.max(0, Number(formData.get("referral_min_referrals_count") || 0))),
    ],
    [
      "referral_partial_payouts_allowed",
      formData.get("referral_partial_payouts_allowed") === "on" ? "true" : "false",
    ],
    [
      "referral_bulk_payouts_enabled",
      formData.get("referral_bulk_payouts_enabled") === "on" ? "true" : "false",
    ],
    [
      "referral_subsequent_subscription_commission",
      formData.get("referral_subsequent_subscription_commission") === "on" ? "true" : "false",
    ],
  ];

  for (const [key, value] of pairs) {
    const { error } = await supabase.from("settings").upsert({ key, value }, { onConflict: "key" });
    if (error) return { error: `Could not save ${key}: ${error.message}` };
  }
  const changed = (key: string, value: string) => previous.has(key) && previous.get(key) !== value;
  const studentChanged = changed("referral_students_enabled", pairs.find(([key]) => key === "referral_students_enabled")![1]);
  const agentChanged = changed("referral_agents_enabled", pairs.find(([key]) => key === "referral_agents_enabled")![1]);
  const masterChanged = changed("referral_enabled", pairs.find(([key]) => key === "referral_enabled")![1]);
  if (studentChanged || agentChanged || masterChanged) {
    const notifyIds = new Set<string>();
    if (studentChanged || masterChanged) {
      const { data: students } = await supabase.from("profiles").select("id").eq("role", "student");
      for (const row of students || []) notifyIds.add(row.id);
    }
    if (agentChanged || masterChanged) {
      const { data: agents } = await supabase.from("referral_profiles").select("user_id").eq("account_type", "agent");
      for (const row of agents || []) notifyIds.add(row.user_id);
    }
    const programmeEnabled = pairs.find(([key]) => key === "referral_enabled")![1] === "true";
    const studentEnabled = pairs.find(([key]) => key === "referral_students_enabled")![1] === "true";
    const agentEnabled = pairs.find(([key]) => key === "referral_agents_enabled")![1] === "true";
    const noticeTitle = !programmeEnabled ? "Referral programme temporarily unavailable" : "Referral programme settings updated";
    const noticeBody = !programmeEnabled
      ? "The referral programme is temporarily unavailable. Your account and previous referral records remain safe. Please check back later."
      : [studentChanged ? `Student referrals are now ${studentEnabled ? "enabled" : "paused"}.` : "", agentChanged ? `The agent programme is now ${agentEnabled ? "enabled" : "paused"}.` : "", masterChanged ? "The main referral programme has been re-enabled." : ""] .filter(Boolean).join(" ") || "Referral programme settings have changed. Check your dashboard for current availability.";
    const rows = [...notifyIds].map((id) => ({ student_id: id, title: noticeTitle, body: noticeBody, read: false }));
    if (rows.length) await supabase.from("notifications").insert(rows);
  }
  revalidatePath("/admin/referrals/settings");
  revalidatePath("/referrals");
  revalidatePath("/agent/dashboard");
  revalidatePath("/agent/referrals");
  revalidatePath("/agent/link");
  revalidatePath("/referrals");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  return { success: true as const };
}

export async function setAgentStatus(
  userId: string,
  status: "active" | "rejected" | "suspended" | "pending",
  note?: string
) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient() || (await createClient());
  const { data: updatedAgent, error } = await admin
    .from("referral_profiles")
    .update({
      status,
      reviewed_by: auth.userId,
      reviewed_at: new Date().toISOString(),
      review_note: note || null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("account_type", "agent")
    .select("user_id")
    .maybeSingle();
  if (error) return { error: error.message };
  if (!updatedAgent) return { error: "No agent application was found for this user. Refresh the list and check the applicant record." };

  const titles: Record<string, string> = {
    active: "Agent application approved",
    rejected: "Agent application rejected",
    suspended: "Agent account suspended",
    pending: "Agent status set to pending",
  };
  await admin.from("notifications").insert({
    student_id: userId,
    title: titles[status] || "Agent status updated",
    body: note || titles[status] || "Your agent status was updated.",
    read: false,
    audience: "agent",
    action_url: "/agent/account",
  });
  await audit(admin as never, auth.userId!, "agent_status", "referral_profile", userId, {
    status,
  });
  revalidatePath("/admin/referrals");
  revalidatePath(`/admin/referrals/${userId}`);
  revalidatePath("/agent/dashboard");
  revalidatePath("/agent/account");
  return { success: true as const };
}

function payoutRef() {
  const n = Date.now().toString().slice(-6);
  return `PAY-${n}`;
}

/** Prepare a payout: reserve selected unpaid commissions. */
export async function preparePayout(input: {
  recipientUserId: string;
  commissionIds: string[];
}) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient();
  if (!admin) return { error: "Admin client unavailable" };
  if (!input.commissionIds.length) return { error: "Select at least one commission" };
  const { data: existingPending, error: pendingLookupError } = await admin
    .from("referral_payouts")
    .select("id, reference")
    .eq("recipient_user_id", input.recipientUserId)
    .eq("status", "awaiting_transfer")
    .limit(1);
  if (pendingLookupError) return { error: pendingLookupError.message };
  if (existingPending?.length) return { error: `This agent already has a payout awaiting receipt and confirmation (${existingPending[0].reference || existingPending[0].id}). Resume that payout below instead of creating another.` };
  const referralSettings = await getReferralSettings();
  if (!referralSettings.bulkPayoutsEnabled && input.commissionIds.length > 1) {
    return { error: "Bulk payouts are disabled. Process one commission at a time." };
  }

  const { data: commissions, error: cErr } = await admin
    .from("referral_commissions")
    .select("*")
    .in("id", input.commissionIds)
    .eq("referrer_user_id", input.recipientUserId)
    .eq("status", "unpaid");
  if (cErr) return { error: cErr.message };
  if (!commissions?.length) return { error: "No eligible unpaid commissions" };
  if (!referralSettings.partialPayoutsAllowed) {
    const { data: allUnpaid, error: allErr } = await admin.from("referral_commissions").select("id").eq("referrer_user_id", input.recipientUserId).eq("status", "unpaid");
    if (allErr) return { error: allErr.message };
    const selected = new Set(input.commissionIds);
    if ((allUnpaid || []).some((row) => !selected.has(row.id))) return { error: "Partial payouts are disabled. Select all unpaid commissions for this recipient." };
  }

  const { data: refProf } = await admin
    .from("referral_profiles")
    .select("*")
    .eq("user_id", input.recipientUserId)
    .single();
  if (!refProf) return { error: "Recipient referral profile not found" };
  if (!refProf.bank_name || !refProf.account_number || !refProf.account_name) {
    return { error: "Recipient has not provided complete bank details" };
  }

  const amount = commissions.reduce((s, c) => s + Number(c.amount_kobo), 0);
  const reference = payoutRef();

  const { data: payout, error: pErr } = await admin
    .from("referral_payouts")
    .insert({
      reference,
      recipient_user_id: input.recipientUserId,
      amount_kobo: amount,
      commission_count: commissions.length,
      status: "awaiting_transfer",
      bank_name: refProf.bank_name,
      account_number: refProf.account_number,
      account_name: refProf.account_name,
      created_by: auth.userId,
    })
    .select("*")
    .single();
  if (pErr || !payout) return { error: pErr?.message || "Failed to create payout" };

  const reservedIds: string[] = [];
  for (const commission of commissions) {
    const { error: itemError } = await admin.from("referral_payout_items").insert({
      payout_id: payout.id,
      commission_id: commission.id,
      amount_kobo: commission.amount_kobo,
    });
    if (itemError) {
      await admin.from("referral_commissions").update({ status: "unpaid", payout_id: null }).in("id", reservedIds).eq("payout_id", payout.id);
      await admin.from("referral_payouts").delete().eq("id", payout.id);
      return { error: `Could not attach commission to payout: ${itemError.message}` };
    }
    const { data: reservedRow, error: reserveError } = await admin.from("referral_commissions")
      .update({ status: "reserved", payout_id: payout.id })
      .eq("id", commission.id)
      .eq("status", "unpaid")
      .select("id")
      .maybeSingle();
    if (reserveError || !reservedRow) {
      await admin.from("referral_commissions").update({ status: "unpaid", payout_id: null }).in("id", [...reservedIds, commission.id]).eq("payout_id", payout.id);
      await admin.from("referral_payouts").delete().eq("id", payout.id);
      return { error: reserveError?.message || "A selected commission was no longer unpaid. No payout was started; refresh and try again." };
    }
    reservedIds.push(commission.id);
  }

  await audit(admin, auth.userId!, "payout_prepared", "referral_payout", payout.id, {
    amount_kobo: amount,
    count: commissions.length,
  });
  revalidatePath("/admin/referrals");
  return { success: true as const, payout };
}

export async function cancelPayout(payoutId: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient();
  if (!admin) return { error: "Admin client unavailable" };

  const { data: payout } = await admin
    .from("referral_payouts")
    .select("*")
    .eq("id", payoutId)
    .single();
  if (!payout) return { error: "Payout not found" };
  if (payout.status === "paid") return { error: "Cannot cancel a paid payout" };

  await admin
    .from("referral_commissions")
    .update({ status: "unpaid", payout_id: null })
    .eq("payout_id", payoutId)
    .eq("status", "reserved");

  await admin
    .from("referral_payouts")
    .update({ status: "cancelled" })
    .eq("id", payoutId);

  await audit(admin, auth.userId!, "payout_cancelled", "referral_payout", payoutId, {});
  revalidatePath("/admin/referrals");
  return { success: true as const };
}

export async function getPayoutReceiptUploadUrl(payoutId: string, contentType: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient();
  if (!admin) return { error: "Admin client unavailable" };

  const { data: payout } = await admin
    .from("referral_payouts")
    .select("recipient_user_id, status")
    .eq("id", payoutId)
    .single();
  if (!payout) return { error: "Payout not found" };
  if (payout.status === "paid") return { error: "Payout already paid" };

  const ext =
    contentType.includes("pdf") ? "pdf" : contentType.includes("png") ? "png" : "jpg";
  const path = `${payout.recipient_user_id}/${payoutId}/${Date.now()}.${ext}`;
  const { data, error } = await admin.storage
    .from("referral-receipts")
    .createSignedUploadUrl(path);
  if (error || !data) return { error: error?.message || "Could not create upload URL" };
  return { path, token: data.token, signedUrl: data.signedUrl };
}

export async function savePayoutReceipt(payoutId: string, receiptPath: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient();
  if (!admin) return { error: "Admin client unavailable" };
  if (!receiptPath?.trim()) return { error: "Receipt path is required" };
  const { data: payout, error: lookupError } = await admin.from("referral_payouts")
    .select("id,status,recipient_user_id")
    .eq("id", payoutId)
    .maybeSingle();
  if (lookupError) return { error: lookupError.message };
  if (!payout) return { error: "Payout not found" };
  if (payout.status !== "awaiting_transfer") return { error: "This payout is no longer awaiting transfer" };
  const expectedPrefix = `${payout.recipient_user_id}/${payoutId}/`;
  if (!receiptPath.startsWith(expectedPrefix)) return { error: "Receipt does not belong to this payout" };
  const { error } = await admin.from("referral_payouts").update({ receipt_path: receiptPath }).eq("id", payoutId).eq("status", "awaiting_transfer");
  if (error) return { error: error.message };
  revalidatePath("/admin/referrals");
  return { success: true as const };
}

export async function completePayout(input: {
  payoutId: string;
  receiptPath: string;
  transactionRef: string;
}) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient();
  if (!admin) return { error: "Admin client unavailable" };

  if (!input.receiptPath?.trim()) return { error: "Receipt is required" };
  if (!input.transactionRef?.trim()) return { error: "Transaction reference is required" };

  const { data: payout } = await admin
    .from("referral_payouts")
    .select("*")
    .eq("id", input.payoutId)
    .single();
  if (!payout) return { error: "Payout not found" };
  if (payout.status === "paid") return { error: "Already paid" };
  if (payout.status !== "awaiting_transfer") return { error: "Payout is not awaiting transfer" };
  if (!payout.receipt_path || payout.receipt_path !== input.receiptPath) return { error: "Upload and save the receipt for this payout before confirming payment" };

  const now = new Date().toISOString();
  const { data: completedPayout, error: uErr } = await admin
    .from("referral_payouts")
    .update({
      status: "paid",
      receipt_path: input.receiptPath,
      transaction_ref: input.transactionRef.trim(),
      completed_by: auth.userId,
      completed_at: now,
    })
    .eq("id", input.payoutId)
    .eq("status", "awaiting_transfer")
    .select("id")
    .maybeSingle();
  if (uErr) return { error: uErr.message };
  if (!completedPayout) return { error: "This payout was already changed. Refresh the page and review its current status." };

  const { data: paidCommissions, error: commissionError } = await admin
    .from("referral_commissions")
    .update({ status: "paid", paid_at: now })
    .eq("payout_id", input.payoutId)
    .eq("status", "reserved")
    .select("id");
  if (commissionError || (paidCommissions || []).length !== Number(payout.commission_count || 0)) {
    await admin.from("referral_commissions").update({ status: "reserved", paid_at: null }).eq("payout_id", input.payoutId).eq("status", "paid");
    await admin.from("referral_payouts").update({ status: "awaiting_transfer", receipt_path: input.receiptPath, transaction_ref: null, completed_by: null, completed_at: null }).eq("id", input.payoutId).eq("status", "paid");
    return { error: commissionError?.message || "The reserved commission records did not match this payout. The payout has been returned to awaiting transfer; no payment was finalized." };
  }

  // Atomic paid total (RPC defined in SETUP_REFERRAL_COMPLETE.sql)
  const amountKobo = Number(payout.amount_kobo) || 0;
  const { error: rpcErr } = await admin.rpc("referral_increment_total_paid", {
    p_user_id: payout.recipient_user_id,
    p_amount_kobo: amountKobo,
  });
  if (rpcErr) {
    console.error("referral_increment_total_paid", rpcErr.message);
  }

  await admin.from("notifications").insert({
    student_id: payout.recipient_user_id,
    title: "Referral Commission Paid!",
    body: `ExamBridge recorded a commission payment of ₦${(
      amountKobo / 100
    ).toLocaleString()} into your registered bank account. Payout reference: ${
      payout.reference || payout.id
    }.`,
    read: false,
    audience: "agent",
    action_url: "/agent/earnings",
  });

  await audit(admin, auth.userId!, "payout_completed", "referral_payout", input.payoutId, {
    amount_kobo: payout.amount_kobo,
  });
  revalidatePath("/admin/referrals");
  revalidatePath("/admin/referrals/payouts");
  return { success: true as const };
}


/** Form-action wrapper: Next.js form action must return void. */
export async function saveReferralSettingsForm(
  formData: FormData
): Promise<void> {
  await saveReferralSettings(formData);
}


export async function reviewBankChangeRequest(
  requestId: string,
  decision: "approved" | "rejected",
  note?: string
) {
  const auth = await requireAdmin();
  if (!auth.ok) return { error: auth.error };
  const admin = adminClient() || (await createClient());

  const { data: req, error: rErr } = await admin
    .from("referral_bank_change_requests")
    .select("*")
    .eq("id", requestId)
    .single();
  if (rErr || !req) return { error: "Request not found" };
  if (req.status !== "pending") return { error: "Request is not pending" };

  if (decision === "approved") {
    const { error: uErr } = await admin
      .from("referral_profiles")
      .update({
        bank_name: req.proposed_bank_name,
        account_number: req.proposed_account_number,
        account_name: req.proposed_account_name,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", req.user_id);
    if (uErr) return { error: uErr.message };
  }

  const { error } = await admin
    .from("referral_bank_change_requests")
    .update({
      status: decision,
      reviewed_by: auth.userId,
      reviewed_at: new Date().toISOString(),
      review_note: note || null,
    })
    .eq("id", requestId);
  if (error) return { error: error.message };

  await admin.from("notifications").insert({
    student_id: req.user_id,
    title:
      decision === "approved"
        ? "Bank details updated"
        : "Bank change request rejected",
    body:
      decision === "approved"
        ? "Your new bank details are now active for commission payouts."
        : note || "Your bank detail change request was rejected.",
    read: false,
    audience: "agent",
    action_url: "/agent/account",
  });

  await audit(admin as never, auth.userId!, "bank_change_" + decision, "bank_change_request", requestId, {
    user_id: req.user_id,
  });
  revalidatePath("/admin/referrals");
  revalidatePath("/admin/referrals/settings");
  revalidatePath("/agent/dashboard");
  revalidatePath("/agent/account");
  return { success: true as const };
}
