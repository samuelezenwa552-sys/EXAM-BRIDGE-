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
    [
      "referral_repeat_subscription_commission_enabled",
      formData.get("referral_repeat_subscription_commission_enabled") === "on" ? "true" : "false",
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
  const admin = adminClient();
  if (!admin) return { error: "Admin database access is unavailable. Check the server configuration." };
  const { data: updated, error } = await admin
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
  if (error) return { error: `Could not update agent status: ${error.message}` };
  if (!updated) return { error: "No matching agent application was found. Refresh the list and try again." };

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
    action_url: status === "active" ? "/agent/dashboard" : "/referrals",
  });
  await audit(admin as never, auth.userId!, "agent_status", "referral_profile", userId, {
    status,
  });
  revalidatePath("/admin/referrals");
  revalidatePath(`/admin/referrals/${userId}`);
  revalidatePath("/admin/dashboard");
  return { success: true as const };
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

  // Call the SECURITY DEFINER RPC with the signed-in user's Supabase session.
  // A service-role client has no auth.uid(), so the database correctly rejects it.
  const sessionClient = await createClient();
  const { data: prepared, error: pErr } = await sessionClient.rpc("referral_prepare_payout", {
    p_recipient_user_id: input.recipientUserId,
    p_commission_ids: input.commissionIds,
  });
  if (pErr) return { error: pErr.message };
  const row = Array.isArray(prepared) ? prepared[0] : prepared;
  if (!row?.payout_id) return { error: "Could not prepare payout" };
  const payout = {
    id: row.payout_id as string,
    reference: row.payout_reference as string,
    amount_kobo: Number(row.payout_amount_kobo),
    commission_count: Number(row.payout_commission_count),
  };

  await audit(admin, auth.userId!, "payout_prepared", "referral_payout", payout.id, {
    amount_kobo: payout.amount_kobo,
    count: payout.commission_count,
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

  await admin
    .from("referral_withdrawal_requests")
    .update({ status: "requested", payout_id: null, reviewed_by: null, reviewed_at: null })
    .eq("payout_id", payoutId)
    .eq("status", "approved");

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

  const { data: payout, error: payoutError } = await admin
    .from("referral_payouts")
    .select("recipient_user_id, status")
    .eq("id", input.payoutId)
    .maybeSingle();
  if (payoutError || !payout) return { error: "Payout not found. Refresh and try again." };
  if (payout.status === "paid" || payout.status === "cancelled") {
    return { error: `This payout is already ${payout.status}.` };
  }
  const expectedPrefix = `${payout.recipient_user_id}/${input.payoutId}/`;
  if (!input.receiptPath.startsWith(expectedPrefix)) {
    return { error: "The uploaded receipt does not belong to this payout." };
  }
  const receiptName = input.receiptPath.slice(expectedPrefix.length);
  const { data: receiptFiles, error: receiptError } = await admin.storage
    .from("referral-receipts")
    .list(`${payout.recipient_user_id}/${input.payoutId}`);
  if (receiptError || !receiptFiles?.some((file) => file.name === receiptName)) {
    return { error: "Receipt upload could not be verified. Upload the receipt again before completing payment." };
  }

  // Use the authenticated session for the RPC so auth.uid() and the database
  // admin check are evaluated against the actual administrator.
  const sessionClient = await createClient();
  const { error } = await sessionClient.rpc("referral_complete_payout", {
    p_payout_id: input.payoutId,
    p_receipt_path: input.receiptPath,
    p_transaction_ref: input.transactionRef.trim(),
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/referrals");
  revalidatePath("/admin/referrals/payouts");
  revalidatePath("/agent/dashboard");
  revalidatePath("/agent/earnings");
  revalidatePath("/agent/receipts");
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
  });

  await audit(admin as never, auth.userId!, "bank_change_" + decision, "bank_change_request", requestId, {
    user_id: req.user_id,
  });
  revalidatePath("/admin/referrals");
  revalidatePath("/agent/dashboard");
  return { success: true as const };
}
