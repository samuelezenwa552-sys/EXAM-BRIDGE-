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
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter?.accountType) q = q.eq("account_type", filter.accountType);
  if (filter?.status) q = q.eq("status", filter.status);
  if (filter?.state) q = q.eq("state", filter.state);
  const { data, error } = await q;
  if (error) throw new Error(`Could not load agent applications: ${error.message}`);

  const rows = data || [];
  const userIds = rows.map((row) => row.user_id).filter(Boolean);
  const { data: profiles, error: profilesError } = userIds.length
    ? await admin.from("profiles").select("id, full_name, email, phone, role, created_at").in("id", userIds)
    : { data: [], error: null };
  if (profilesError) throw new Error(`Could not load applicant account details: ${profilesError.message}`);
  const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  return rows.map((row) => ({ ...row, profiles: profileById.get(row.user_id) || null }));
}

export async function getReferrerAdminDetail(userId: string) {
  const admin = client();
  const { data: profile, error: profileError } = await admin
    .from("referral_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (profileError) throw new Error(`Could not load agent profile: ${profileError.message}`);
  if (!profile) return { profile: null, commissions: [], referrals: [], payouts: [], bankRequests: [], unpaid: [] };

  const [accountResult, commissionsResult, referralsResult, bankRequestsResult, payoutsResult] = await Promise.all([
    admin.from("profiles").select("id, full_name, email, phone, role, created_at").eq("id", userId).maybeSingle(),
    admin.from("referral_commissions").select("*").eq("referrer_user_id", userId).order("created_at", { ascending: false }),
    admin.from("referrals").select("*").eq("referrer_user_id", userId).order("created_at", { ascending: false }),
    admin.from("referral_bank_change_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    admin.from("referral_payouts").select("*").eq("recipient_user_id", userId).order("created_at", { ascending: false }),
  ]);
  if (accountResult.error) throw new Error(`Could not load applicant account details: ${accountResult.error.message}`);
  if (commissionsResult.error) throw new Error(`Could not load agent commissions: ${commissionsResult.error.message}`);
  if (referralsResult.error) throw new Error(`Could not load referred students: ${referralsResult.error.message}`);
  if (bankRequestsResult.error) throw new Error(`Could not load bank requests: ${bankRequestsResult.error.message}`);
  if (payoutsResult.error) throw new Error(`Could not load payouts: ${payoutsResult.error.message}`);

  const referrals = referralsResult.data || [];
  const studentIds = referrals.map((row) => row.referred_user_id).filter(Boolean);
  const { data: students, error: studentsError } = studentIds.length
    ? await admin.from("profiles").select("id, full_name, email, phone").in("id", studentIds)
    : { data: [], error: null };
  if (studentsError) throw new Error(`Could not load referred student details: ${studentsError.message}`);
  const studentById = new Map((students || []).map((student) => [student.id, student]));
  const referralsWithStudents = referrals.map((row) => ({ ...row, student: studentById.get(row.referred_user_id) || null }));
  const commissions = commissionsResult.data || [];
  return {
    profile: { ...profile, profiles: accountResult.data || null },
    commissions,
    referrals: referralsWithStudents,
    payouts: payoutsResult.data || [],
    bankRequests: bankRequestsResult.data || [],
    unpaid: commissions.filter((commission) => commission.status === "unpaid"),
  };
}

export async function listPayouts() {
  const admin = client();
  const { data, error } = await admin
    .from("referral_payouts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Could not load referral payouts: ${error.message}`);
  const rows = data || [];
  const userIds = [...new Set(rows.map((row) => row.recipient_user_id).filter(Boolean))];
  const { data: profiles, error: profilesError } = userIds.length
    ? await admin.from("profiles").select("id, full_name, email").in("id", userIds)
    : { data: [], error: null };
  if (profilesError) throw new Error(`Could not load payout recipient details: ${profilesError.message}`);
  const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  return rows.map((row) => ({ ...row, profiles: profileById.get(row.recipient_user_id) || null }));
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
  const results = [profiles, commissions, payouts, pendingAgents, activeAgents, suspendedAgents, agentProfiles];
  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(`Could not load referral statistics: ${failed.error.message}`);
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
