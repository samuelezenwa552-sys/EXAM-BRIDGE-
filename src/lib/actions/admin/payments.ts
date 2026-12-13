"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/actions/admin/guard";
import { creditCommissionForApprovedPayment } from "@/lib/actions/referral/core";

export async function approvePayment(paymentId: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    admin = await createClient();
  }

  const { data: payment, error: pErr } = await admin
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .single();
  if (pErr || !payment) return { success: false as const, error: "Payment not found" };

  const expires = new Date();
  expires.setDate(expires.getDate() + 30);

  await admin
    .from("payments")
    .update({
      status: "approved",
      verified_by: auth.userId,
      verified_at: new Date().toISOString(),
    })
    .eq("id", paymentId);

  await admin
    .from("profiles")
    .update({
      status: "active",
      subscription_expires_at: expires.toISOString(),
    })
    .eq("id", payment.student_id);

  await admin.from("notifications").insert({ student_id: payment.student_id, title: "Subscription payment approved", body: "Your payment has been approved and your ExamBridge subscription is active.", read: false, audience: "student", action_url: "/dashboard" });

  // Referral: credit one-time commission for first approved subscription payment
  try {
    await creditCommissionForApprovedPayment({
      id: payment.id,
      student_id: payment.student_id,
    });
  } catch (e) {
    console.error("referral commission", e);
  }

  revalidatePath("/admin/payments");
  revalidatePath("/admin/referrals");
  revalidatePath("/referrals");
  revalidatePath("/admin/subscriptions");
  revalidatePath("/admin/users");
  revalidatePath("/admin/dashboard");
  return { success: true as const };
}

export async function rejectPayment(paymentId: string) {
  const auth = await requireAdmin();
  if (!auth.ok) return { success: false as const, error: auth.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("payments")
    .update({
      status: "rejected",
      verified_by: auth.userId,
      verified_at: new Date().toISOString(),
    })
    .eq("id", paymentId);
  if (error) return { success: false as const, error: error.message };
  const { data: payment } = await supabase.from("payments").select("student_id").eq("id", paymentId).maybeSingle();
  if (payment?.student_id) await supabase.from("notifications").insert({ student_id: payment.student_id, title: "Subscription payment not approved", body: "Your payment receipt was not approved. Please review the details and contact support if you need help.", read: false, audience: "student", action_url: "/subscribe" });

  revalidatePath("/admin/payments");
  return { success: true as const };
}
