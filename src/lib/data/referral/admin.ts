
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function client() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

type AgentProfileRow = {
  user_id: string;
  account_type: string;
  status: string;
  referral_code: string;
  created_at: string;
  profiles: {
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    role: string | null;
    created_at: string | null;
  } | null;
  registered_count: number;
  subscribed_count: number;
  awaiting_payout_count: number;
};

type BankApplicant = {
  id: string;
  full_name: string | null;
  email: string | null;
} | null;

type PendingBankRequest = {
  id: string;
  user_id: string;
  proposed_bank_name: string;
  proposed_account_number: string;
  proposed_account_name: string;
  reason: string | null;
  status: string;
  created_at: string;
  applicant: BankApplicant;
};

export async function listAgentProfiles(
  status?: "pending" | "active"
): Promise<{
  rows: AgentProfileRow[];
  error: string | null;
}> {
  const db = client() || (await createClient());

  let query = db
    .from("referral_profiles")
    .select("*")
    .eq("account_type", "agent");

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return { rows: [], error: error.message || error.code || "Unknown referral profile query error" };
  }

  const rows = data || [];

  if (!rows.length) {
    return { rows: [], error: null };
  }

  const ids = rows.map((row) => String(row.user_id));

  const { data: agentProfiles, error: agentProfilesError } = await db
    .from("profiles")
    .select("id, full_name, email, phone, role, created_at")
    .in("id", ids);

  if (agentProfilesError) {
    console.error("Referral admin: agent profile lookup failed", {
      code: agentProfilesError.code,
      message: agentProfilesError.message,
      details: agentProfilesError.details,
      hint: agentProfilesError.hint,
    });
    return {
      rows: [],
      error: `Agent profile lookup: ${agentProfilesError.message || agentProfilesError.code || "Unknown database error"}`,
    };
  }

  const agentProfileMap = new Map(
    (agentProfiles || []).map((profile) => [String(profile.id), profile])
  );

  const [
    { data: referrals, error: referralError },
    { data: commissions, error: commissionError },
  ] = await Promise.all([
    db
      .from("referrals")
      .select("referrer_user_id, referred_user_id, status")
      .in("referrer_user_id", ids),

    db
      .from("referral_commissions")
      .select("referrer_user_id, referred_user_id, status")
      .in("referrer_user_id", ids),
  ]);

  const countErrors: string[] = [];
  if (referralError) {
    console.error("Referral admin: referral count query failed", {
      code: referralError.code,
      message: referralError.message,
      details: referralError.details,
      hint: referralError.hint,
    });
    countErrors.push(`Referral counts: ${referralError.message || referralError.code || "Unknown database error"}`);
  }
  if (commissionError) {
    console.error("Referral admin: commission count query failed", {
      code: commissionError.code,
      message: commissionError.message,
      details: commissionError.details,
      hint: commissionError.hint,
    });
    countErrors.push(`Commission counts: ${commissionError.message || commissionError.code || "Unknown database error"}`);
  }

  const referralCounts = new Map<string, number>();
  const subscribedCounts = new Map<string, number>();
  const awaitingPayoutCounts = new Map<string, number>();

  for (const row of referrals || []) {
    const id = String(row.referrer_user_id);

    referralCounts.set(
      id,
      (referralCounts.get(id) || 0) + 1
    );

    if (row.status === "subscribed") {
      subscribedCounts.set(
        id,
        (subscribedCounts.get(id) || 0) + 1
      );
    }
  }

  for (const commission of commissions || []) {
    if (
      commission.status === "unpaid" ||
      commission.status === "pending" ||
      commission.status === "processing"
    ) {
      const id = String(commission.referrer_user_id);

      awaitingPayoutCounts.set(
        id,
        (awaitingPayoutCounts.get(id) || 0) + 1
      );
    }
  }

  const enriched: AgentProfileRow[] = rows.map((row) => ({
    ...row,
    profiles: agentProfileMap.get(String(row.user_id)) || null,
    registered_count:
      referralError ? 0 : referralCounts.get(String(row.user_id)) || 0,
    subscribed_count:
      commissionError ? 0 : subscribedCounts.get(String(row.user_id)) || 0,
    awaiting_payout_count:
      awaitingPayoutCounts.get(String(row.user_id)) || 0,
  }));

  if (status === "active") {
    enriched.sort(
      (a, b) =>
        b.subscribed_count - a.subscribed_count ||
        b.awaiting_payout_count - a.awaiting_payout_count ||
        b.registered_count - a.registered_count ||
        String(a.created_at).localeCompare(String(b.created_at))
    );
  }

  return {
    rows: enriched,
    error: countErrors.length ? countErrors.join(" · ") : null,
  };
}

export async function listPendingAgentBankRequests(): Promise<{
  rows: PendingBankRequest[];
  error: string | null;
}> {
  const db = client() || (await createClient());

  const { data, error } = await db
    .from("referral_bank_change_requests")
    .select(
      "id, user_id, proposed_bank_name, proposed_account_number, proposed_account_name, reason, status, created_at"
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(300);

  if (error) {
    return {
      rows: [],
      error: error.message || error.code || "Unknown bank requests query error",
    };
  }

  const rows = data || [];

  if (!rows.length) {
    return {
      rows: [],
      error: null,
    };
  }

  const ids = [...new Set(rows.map((row) => String(row.user_id)))];

  const {
    data: profiles,
    error: profileError,
  } = await db
    .from("profiles")
    .select("id, full_name, email")
    .in("id", ids);

  if (profileError) {
    return {
      rows: [],
      error: `Bank requests loaded, but applicant details failed: ${profileError.message || profileError.code || "Unknown applicant profile query error"}`,
    };
  }

  const profileMap = new Map<string, BankApplicant>(
    (profiles || []).map((profile) => [
      String(profile.id),
      {
        id: String(profile.id),
        full_name: profile.full_name,
        email: profile.email,
      },
    ])
  );

  const enrichedRows: PendingBankRequest[] = rows.map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    proposed_bank_name: String(row.proposed_bank_name || ""),
    proposed_account_number: String(row.proposed_account_number || ""),
    proposed_account_name: String(row.proposed_account_name || ""),
    reason: row.reason ? String(row.reason) : null,
    status: String(row.status),
    created_at: String(row.created_at),
    applicant: profileMap.get(String(row.user_id)) || null,
  }));

  return {
    rows: enrichedRows,
    error: null,
  };
}

export async function getReferrerAdminDetail(userId: string) {
  const db = client() || (await createClient());

  const [
    { data: profile },
    { data: commissions },
    { data: referrals },
    { data: payouts },
  ] = await Promise.all([
    db
      .from("referral_profiles")
      .select("*")
      .eq("user_id", userId)
      .eq("account_type", "agent")
      .maybeSingle(),

    db
      .from("referral_commissions")
      .select("*")
      .eq("referrer_user_id", userId)
      .order("created_at", { ascending: false }),

    db
      .from("referrals")
      .select("*")
      .eq("referrer_user_id", userId)
      .order("created_at", { ascending: false }),

    db
      .from("referral_payouts")
      .select("*")
      .eq("recipient_user_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const { data: agentProfile } = profile
    ? await db
        .from("profiles")
        .select("id, full_name, email, phone, role, created_at")
        .eq("id", userId)
        .maybeSingle()
    : { data: null };

  const profileWithDetails = profile
    ? { ...profile, profiles: agentProfile || null }
    : null;

  const referredIds = [
    ...new Set(
      [
        ...(commissions || []).map((commission) => commission.referred_user_id),
        ...(referrals || []).map((referral) => referral.referred_user_id),
      ].filter(Boolean)
    ),
  ];

  const { data: students } = referredIds.length
    ? await db
        .from("profiles")
        .select("id, full_name, email")
        .in("id", referredIds)
    : { data: [] };

  const studentMap = new Map(
    (students || []).map((student) => [student.id, student])
  );

  const commissionsWithStudents = (commissions || []).map(
    (commission) => ({
      ...commission,
      referred_student:
        studentMap.get(commission.referred_user_id) || null,
    })
  );

  const referralsWithStudents = (referrals || []).map((referral) => ({
    ...referral,
    referred_student:
      studentMap.get(referral.referred_user_id) || null,
  }));

  return {
    profile: profileWithDetails,
    commissions: commissionsWithStudents,
    referrals: referralsWithStudents,
    payouts: payouts || [],
    unpaid: commissionsWithStudents.filter(
      (commission) => commission.status === "unpaid"
    ),
  };
}

export async function listPayouts() {
  const db = client() || (await createClient());

  const { data } = await db
    .from("referral_payouts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = data || [];
  if (!rows.length) return [];

  const recipientIds = [...new Set(rows.map((row) => String(row.recipient_user_id)))];
  const { data: recipientProfiles } = await db
    .from("profiles")
    .select("id, full_name, email")
    .in("id", recipientIds);

  const recipientMap = new Map(
    (recipientProfiles || []).map((profile) => [String(profile.id), profile])
  );

  return rows.map((row) => ({
    ...row,
    profiles: recipientMap.get(String(row.recipient_user_id)) || null,
  }));
}

export async function referralAdminStats() {
  const db = client() || (await createClient());

  const [
    agents,
    pendingAgents,
    bankRequests,
    commissions,
    payouts,
  ] = await Promise.all([
    db
      .from("referral_profiles")
      // The current schema uses user_id as the primary key; there is no id column.
      .select("user_id", { count: "exact", head: true })
      .eq("account_type", "agent"),

    db
      .from("referral_profiles")
      // Keep the pending-agent count aligned with the same primary key.
      .select("user_id", { count: "exact", head: true })
      .eq("account_type", "agent")
      .eq("status", "pending"),

    db
      .from("referral_bank_change_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),

    db
      .from("referral_commissions")
      .select("amount_kobo, status"),

    db
      .from("referral_payouts")
      .select("amount_kobo, status"),
  ]);

  const errors: string[] = [];
  const statResults = [
    { label: "Agent totals", result: agents },
    { label: "Pending-agent totals", result: pendingAgents },
    { label: "Pending bank-account totals", result: bankRequests },
    { label: "Commission totals", result: commissions },
    { label: "Payout totals", result: payouts },
  ];
  for (const entry of statResults) {
    if (!entry.result.error) continue;
    const item = entry.result.error;
    console.error(`Referral admin: ${entry.label} query failed`, {
      code: item.code,
      message: item.message,
      details: item.details,
      hint: item.hint,
    });
    errors.push(`${entry.label}: ${item.message || item.code || "Unknown database error"}`);
  }

  const allCommissions = commissions.data || [];

  return {
    agents: agents.count || 0,
    pendingAgents: pendingAgents.count || 0,
    bankRequests: bankRequests.count || 0,

    unpaidKobo: allCommissions
      .filter((item) => item.status === "unpaid")
      .reduce(
        (total, item) => total + Number(item.amount_kobo),
        0
      ),

    paidKobo: allCommissions
      .filter((item) => item.status === "paid")
      .reduce(
        (total, item) => total + Number(item.amount_kobo),
        0
      ),

    payouts: (payouts.data || []).length,

    error: errors.length ? errors.join(" · ") : null,
  };
}
