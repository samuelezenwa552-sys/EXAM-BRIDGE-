"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";
import { nairaToKobo } from "@/lib/data/referral/settings";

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
  ];

  for (const [key, value] of pairs) {
    await supabase.from("settings").upsert({ key, value }, { onConflict: "key" });
  }
  revalidatePath("/admin/referrals/settings");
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
  const { error } = await admin
    .from("referral_profiles")
    .update({
      status,
      reviewed_by: auth.userId,
      reviewed_at: new Date().toISOString(),
      review_note: note || null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("account_type", "agent");
  if (error) return { error: error.message };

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
    type: "referral",
    read: false,
  });
  await audit(admin as never, auth.userId!, "agent_status", "referral_profile", userId, {
    status,
  });
  revalidatePath("/admin/referrals");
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

  const { data: commissions, error: cErr } = await admin
    .from("referral_commissions")
    .select("*")
    .in("id", input.commissionIds)
    .eq("referrer_user_id", input.recipientUserId)
    .eq("status", "unpaid");
  if (cErr) return { error: cErr.message };
  if (!commissions?.length) return { error: "No eligible unpaid commissions" };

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

  for (const c of commissions) {
    await admin.from("referral_payout_items").insert({
      payout_id: payout.id,
      commission_id: c.id,
      amount_kobo: c.amount_kobo,
    });
    await admin
      .from("referral_commissions")
      .update({ status: "reserved", payout_id: payout.id })
      .eq("id", c.id)
      .eq("status", "unpaid");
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
  if (payout.status === "cancelled") return { error: "Payout was cancelled" };

  const now = new Date().toISOString();
  const { error: uErr } = await admin
    .from("referral_payouts")
    .update({
      status: "paid",
      receipt_path: input.receiptPath,
      transaction_ref: input.transactionRef.trim(),
      completed_by: auth.userId,
      completed_at: now,
    })
    .eq("id", input.payoutId)
    .neq("status", "paid");
  if (uErr) return { error: uErr.message };

  await admin
    .from("referral_commissions")
    .update({ status: "paid", paid_at: now })
    .eq("payout_id", input.payoutId)
    .in("status", ["reserved", "unpaid"]);

  // Update paid totals on profile
  await admin
    .from("referral_profiles")
    .update({
      total_paid_kobo: admin.rpc
        ? undefined
        : undefined,
      updated_at: now,
    })
    .eq("user_id", payout.recipient_user_id);

  // Best-effort increment
  const { data: prof } = await admin
    .from("referral_profiles")
    .select("total_paid_kobo")
    .eq("user_id", payout.recipient_user_id)
    .single();
  if (prof) {
    await admin
      .from("referral_profiles")
      .update({
        total_paid_kobo: Number(prof.total_paid_kobo || 0) + Number(payout.amount_kobo),
      })
      .eq("user_id", payout.recipient_user_id);
  }

  await admin.from("notifications").insert({
    student_id: payout.recipient_user_id,
    title: "Referral Commission Paid!",
    body: `ExamBridge recorded a commission payment of ₦${(
      Number(payout.amount_kobo) / 100
    ).toLocaleString()} into your registered bank account. Payout reference: ${payout.reference}.`,
    type: "referral",
    read: false,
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
    type: "referral",
    read: false,
  });

  await audit(admin as never, auth.userId!, "bank_change_" + decision, "bank_change_request", requestId, {
    user_id: req.user_id,
  });
  revalidatePath("/admin/referrals");
  revalidatePath("/agent/dashboard");
  return { success: true as const };
}
