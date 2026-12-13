import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function client() {
  try { return createAdminClient(); } catch { return null; }
}

async function getProfiles(userIds: string[]) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return new Map<string, Record<string, unknown>>();
  const db = client() || await createClient();
  const { data, error } = await db.from("profiles")
    .select("id, full_name, email, phone, role, state_of_origin, created_at")
    .in("id", ids);
  if (error) throw new Error(`Could not load account profiles: ${error.message}`);
  return new Map((data || []).map((p) => [String(p.id), p as Record<string, unknown>]));
}

export async function listReferralProfiles(filter?: { accountType?: string; status?: string }) {
  const db = client() || await createClient();
  let q = db.from("referral_profiles").select("*")
    .order("created_at", { ascending: false }).limit(200);
  if (filter?.accountType) q = q.eq("account_type", filter.accountType);
  if (filter?.status) q = q.eq("status", filter.status);
  const { data, error } = await q;
  if (error) throw new Error(`Could not load referral profiles: ${error.message}`);
  const rows = data || [];
  const profiles = await getProfiles(rows.map((r) => String(r.user_id)));
  return rows.map((r) => ({ ...r, profiles: profiles.get(String(r.user_id)) || null }));
}

export async function getReferrerAdminDetail(userId: string) {
  const db = client() || await createClient();
  const [profileResult, commissionsResult, referralsResult, payoutsResult, bankResult, withdrawalsResult] = await Promise.all([
    db.from("referral_profiles").select("*").eq("user_id", userId).maybeSingle(),
    db.from("referral_commissions").select("*").eq("referrer_user_id", userId).order("created_at", { ascending: false }),
    db.from("referrals").select("*").eq("referrer_user_id", userId).order("created_at", { ascending: false }),
    db.from("referral_payouts").select("*").eq("recipient_user_id", userId).order("created_at", { ascending: false }),
    db.from("referral_bank_change_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    db.from("referral_withdrawal_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  for (const result of [profileResult, commissionsResult, referralsResult, payoutsResult, bankResult, withdrawalsResult]) {
    if (result.error) throw new Error(result.error.message);
  }
  const referrals = referralsResult.data || [];
  const commissions = commissionsResult.data || [];
  const profiles = await getProfiles([
    userId,
    ...referrals.map((r) => String(r.referred_user_id)),
    ...commissions.map((c) => String(c.referred_user_id)),
  ]);
  return {
    profile: profileResult.data ? { ...profileResult.data, profiles: profiles.get(userId) || null } : null,
    commissions,
    referrals: referrals.map((r) => ({ ...r, student: profiles.get(String(r.referred_user_id)) || null })),
    payouts: payoutsResult.data || [],
    withdrawals: withdrawalsResult.data || [],
    pendingPayouts: (payoutsResult.data || []).filter((p) => ["awaiting_transfer", "processing"].includes(String(p.status))),
    bankRequests: bankResult.data || [],
    unpaid: commissions.filter((c) => c.status === "unpaid").map((c) => {
      const student = profiles.get(String(c.referred_user_id));
      const name = String(student?.full_name || student?.email || "Student");
      return { ...c, student_label: `${name} · ${String(c.referred_user_id).slice(0, 8)}…` };
    }),
    stats: {
      referred: referrals.length,
      commissionCount: commissions.length,
      earnedKobo: commissions.reduce((s, c) => s + Number(c.amount_kobo || 0), 0),
      unpaidKobo: commissions.filter((c) => c.status === "unpaid").reduce((s,c) => s + Number(c.amount_kobo || 0), 0),
      paidKobo: commissions.filter((c) => c.status === "paid").reduce((s,c) => s + Number(c.amount_kobo || 0), 0),
    },
  };
}

export async function listPayouts() {
  const db = client() || await createClient();
  const { data, error } = await db.from("referral_payouts").select("*")
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const rows = data || [];
  const profiles = await getProfiles(rows.map((r) => String(r.recipient_user_id)));
  return rows.map((r) => ({ ...r, profiles: profiles.get(String(r.recipient_user_id)) || null }));
}

export async function referralAdminStats() {
  const db = client() || await createClient();
  const [profiles, pending, active, commissions] = await Promise.all([
    db.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent"),
    db.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent").eq("status", "pending"),
    db.from("referral_profiles").select("user_id", { count: "exact", head: true }).eq("account_type", "agent").eq("status", "active"),
    db.from("referral_commissions").select("amount_kobo, status"),
  ]);
  for (const result of [profiles, pending, active, commissions]) if (result.error) throw new Error(result.error.message);
  const all = commissions.data || [];
  const sum = (status: string) => all.filter(c => c.status === status).reduce((s,c) => s + Number(c.amount_kobo || 0), 0);
  return { agents: profiles.count || 0, pendingAgents: pending.count || 0, activeAgents: active.count || 0,
    unpaidKobo: sum("unpaid"), paidKobo: sum("paid"), commissions: all.length };
}
