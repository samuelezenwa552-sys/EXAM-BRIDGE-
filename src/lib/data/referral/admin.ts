import { createAdminClient } from "@/lib/supabase/admin";

function client() {
  // Admin referral data contains private applicant and banking information.
  // Never silently fall back to a normal user client here.
  return createAdminClient();
}

export async function listReferralProfiles(filter?: {
  accountType?: string;
  status?: string;
  state?: string;
}) {
  const admin = client();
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
  const { data, error } = await q;
  if (error) throw new Error(`Could not load agent applications: ${error.message}`);
  return data || [];
}

export async function getReferrerAdminDetail(userId: string) {
  const admin = client();
  const { data: profile, error: profileError } = await admin
    .from("referral_profiles")
    .select("*, profiles:user_id(full_name, email, phone, role, created_at)")
    .eq("user_id", userId)
    .maybeSingle();
  if (profileError) throw new Error(`Could not load agent profile: ${profileError.message}`);
  const { data: commissions, error: commissionsError } = await admin
    .from("referral_commissions")
    .select("*")
    .eq("referrer_user_id", userId)
    .order("created_at", { ascending: false });
  if (commissionsError) throw new Error(`Could not load agent commissions: ${commissionsError.message}`);
  const { data: referrals, error: referralsError } = await admin
    .from("referrals")
    .select("*, student:referred_user_id(full_name, email, phone)")
    .eq("referrer_user_id", userId)
    .order("created_at", { ascending: false });
  if (referralsError) throw new Error(`Could not load referred students: ${referralsError.message}`);
  const { data: bankRequests, error: bankRequestsError } = await admin
    .from("referral_bank_change_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (bankRequestsError) throw new Error(`Could not load bank requests: ${bankRequestsError.message}`);
  const { data: payouts, error: payoutsError } = await admin
    .from("referral_payouts")
    .select("*")
    .eq("recipient_user_id", userId)
    .order("created_at", { ascending: false });
  if (payoutsError) throw new Error(`Could not load payouts: ${payoutsError.message}`);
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
  const admin = client();
  const { data } = await admin
    .from("referral_payouts")
    .select("*, profiles:recipient_user_id(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(100);
  return data || [];
}

export async function referralAdminStats() {
  const admin = client();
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
