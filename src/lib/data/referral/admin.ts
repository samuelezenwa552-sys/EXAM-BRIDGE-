import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function client() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

export async function listReferralProfiles(filter?: {
  accountType?: string;
  status?: string;
  state?: string;
}) {
  const admin = client() || (await createClient());
  let q = admin
    .from("referral_profiles")
    .select(
      "*, profiles:user_id(full_name, email, phone, role, created_at)"
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter?.accountType) q = q.eq("account_type", filter.accountType);
  if (filter?.status) q = q.eq("status", filter.status);
  if (filter?.state) q = q.eq("state", filter.state);
  const { data } = await q;
  return data || [];
}

export async function getReferrerAdminDetail(userId: string) {
  const admin = client() || (await createClient());
  const { data: profile } = await admin
    .from("referral_profiles")
    .select("*, profiles:user_id(full_name, email, phone, role, created_at)")
    .eq("user_id", userId)
    .maybeSingle();
  const { data: commissions } = await admin
    .from("referral_commissions")
    .select("*")
    .eq("referrer_user_id", userId)
    .order("created_at", { ascending: false });
  const { data: referrals } = await admin
    .from("referrals")
    .select("*, student:referred_user_id(full_name, email, phone)")
    .eq("referrer_user_id", userId)
    .order("created_at", { ascending: false });
  const { data: bankRequests } = await admin
    .from("referral_bank_change_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const { data: payouts } = await admin
    .from("referral_payouts")
    .select("*")
    .eq("recipient_user_id", userId)
    .order("created_at", { ascending: false });
  const unpaid = (commissions || []).filter((c) => c.status === "unpaid");
  return {
    profile,
    commissions: commissions || [],
    referrals: referrals || [],
    payouts: payouts || [],
    bankRequests: bankRequests || [],
    unpaid,
  };
}

export async function listPayouts() {
  const admin = client() || (await createClient());
  const { data } = await admin
    .from("referral_payouts")
    .select("*, profiles:recipient_user_id(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(100);
  return data || [];
}

export async function referralAdminStats() {
  const admin = client() || (await createClient());
  const [profiles, commissions, payouts, pendingAgents, activeAgents, suspendedAgents, agentProfiles] = await Promise.all([
    admin.from("referral_profiles").select("user_id", { count: "exact", head: true }),
    admin.from("referral_commissions").select("amount_kobo, status"),
    admin.from("referral_payouts").select("amount_kobo, status"),
    admin
      .from("referral_profiles")
      .select("user_id", { count: "exact", head: true })
      .eq("account_type", "agent")
      .eq("status", "pending"),
    admin.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent").eq("status", "active"),
    admin.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent").eq("status", "suspended"),
    admin.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent"),
  ]);
  const allC = commissions.data || [];
  const unpaid = allC
    .filter((c) => c.status === "unpaid")
    .reduce((s, c) => s + Number(c.amount_kobo), 0);
  const paid = allC
    .filter((c) => c.status === "paid")
    .reduce((s, c) => s + Number(c.amount_kobo), 0);
  return {
    profiles: profiles.count || 0,
    agentProfiles: agentProfiles.count || 0,
    pendingAgents: pendingAgents.count || 0,
    activeAgents: activeAgents.count || 0,
    suspendedAgents: suspendedAgents.count || 0,
    unpaidKobo: unpaid,
    paidKobo: paid,
    commissions: allC.length,
    payouts: (payouts.data || []).length,
  };
}
