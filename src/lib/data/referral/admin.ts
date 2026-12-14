import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function getDatabase() {
  try {
    return createAdminClient();
  } catch {
    return createClient();
  }
}

export async function listReferralProfiles(filter?: {
  accountType?: string;
  status?: string;
}) {
  const db = await getDatabase();
  let query = db.from("referral_profiles").select("*")
    .order("created_at", { ascending: false }).limit(200);
  if (filter?.accountType) query = query.eq("account_type", filter.accountType);
  if (filter?.status) query = query.eq("status", filter.status);

  const { data, error } = await query;
  if (error) return { profiles: [], error: error.message };
  const rows = data || [];
  if (!rows.length) return { profiles: [], error: null };

  const userIds = [...new Set(rows.map((row) => row.user_id).filter(Boolean))];
  const { data: users, error: usersError } = await db.from("profiles")
    .select("id, full_name, email, phone, role, created_at")
    .in("id", userIds);
  if (usersError) return { profiles: [], error: `Referral profiles loaded, but user details could not be loaded: ${usersError.message}` };

  const userMap = new Map((users || []).map((user) => [user.id, user]));
  return {
    profiles: rows.map((row) => ({ ...row, profiles: userMap.get(row.user_id) || null })),
    error: null,
  };
}

export async function listPendingAgentBankRequests() {
  const db = await getDatabase();
  const { data, error } = await db.from("referral_bank_change_requests")
    .select("id,user_id,proposed_bank_name,proposed_account_number,proposed_account_name,reason,status,created_at")
    .eq("status", "pending").order("created_at", { ascending: true }).limit(200);
  if (error) return { requests: [], error: error.message };
  const rows = data || [];
  if (!rows.length) return { requests: [], error: null };
  const ids = [...new Set(rows.map((row) => row.user_id).filter(Boolean))];
  const { data: users, error: usersError } = await db.from("profiles")
    .select("id,full_name,email,phone").in("id", ids);
  if (usersError) return { requests: [], error: `Bank requests loaded, but applicant details could not be loaded: ${usersError.message}` };
  const userMap = new Map((users || []).map((user) => [user.id, user]));
  return { requests: rows.map((row) => ({ ...row, applicant: userMap.get(row.user_id) || null })), error: null };
}

export async function getReferrerAdminDetail(userId: string) {
  const db = await getDatabase();
  const { data: rawProfile } = await db.from("referral_profiles").select("*")
    .eq("user_id", userId).maybeSingle();
  let profile = rawProfile;
  if (rawProfile) {
    const { data: user } = await db.from("profiles")
      .select("id,full_name,email,phone,role,created_at").eq("id", userId).maybeSingle();
    profile = { ...rawProfile, profiles: user || null };
  }
  const { data: commissions } = await db.from("referral_commissions").select("*")
    .eq("referrer_user_id", userId).order("created_at", { ascending: false });
  const { data: referrals } = await db.from("referrals").select("*")
    .eq("referrer_user_id", userId).order("created_at", { ascending: false });
  const { data: payouts } = await db.from("referral_payouts").select("*")
    .eq("recipient_user_id", userId).order("created_at", { ascending: false });
  const referredIds = Array.from(new Set((commissions || []).map((c) => c.referred_user_id).filter(Boolean)));
  const { data: referredProfiles } = referredIds.length
    ? await db.from("profiles").select("id,full_name,email").in("id", referredIds)
    : { data: [] };
  const referredMap = new Map((referredProfiles || []).map((row) => [row.id, row]));
  const commissionsWithStudents = (commissions || []).map((commission) => ({
    ...commission, referred_student: referredMap.get(commission.referred_user_id) || null,
  }));
  return {
    profile,
    commissions: commissionsWithStudents,
    referrals: referrals || [],
    payouts: payouts || [],
    unpaid: commissionsWithStudents.filter((c) => c.status === "unpaid"),
  };
}

export async function listPayouts() {
  const db = await getDatabase();
  const { data } = await db.from("referral_payouts").select("*")
    .order("created_at", { ascending: false }).limit(100);
  const rows = data || [];
  const ids = [...new Set(rows.map((row) => row.recipient_user_id).filter(Boolean))];
  const { data: users } = ids.length
    ? await db.from("profiles").select("id,full_name,email").in("id", ids)
    : { data: [] };
  const userMap = new Map((users || []).map((user) => [user.id, user]));
  return rows.map((row) => ({ ...row, profiles: userMap.get(row.recipient_user_id) || null }));
}

export async function referralAdminStats() {
  const db = await getDatabase();
  const [profiles, commissions, payouts, pendingAgents] = await Promise.all([
    db.from("referral_profiles").select("id", { count: "exact", head: true }),
    db.from("referral_commissions").select("amount_kobo,status"),
    db.from("referral_payouts").select("amount_kobo,status"),
    db.from("referral_profiles").select("id", { count: "exact", head: true })
      .eq("account_type", "agent").eq("status", "pending"),
  ]);
  const firstError = profiles.error || commissions.error || payouts.error || pendingAgents.error;
  if (firstError) return {
    profiles: 0, pendingAgents: 0, unpaidKobo: 0, paidKobo: 0,
    commissions: 0, payouts: 0, error: firstError.message,
  };
  const allCommissions = commissions.data || [];
  return {
    profiles: profiles.count || 0,
    pendingAgents: pendingAgents.count || 0,
    unpaidKobo: allCommissions.filter((c) => c.status === "unpaid")
      .reduce((sum, c) => sum + Number(c.amount_kobo || 0), 0),
    paidKobo: allCommissions.filter((c) => c.status === "paid")
      .reduce((sum, c) => sum + Number(c.amount_kobo || 0), 0),
    commissions: allCommissions.length,
    payouts: (payouts.data || []).length,
    error: null,
  };
}
