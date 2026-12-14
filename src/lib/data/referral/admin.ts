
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
    return { rows: [], error: error.message };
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
    return {
      rows: [],
      error: `Agent profile details failed: ${agentProfilesError.message}`,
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

  if (referralError) {
    return {
      rows: [],
      error: `Agent registration counts failed: ${referralError.message}`,
    };
  }

  if (commissionError) {
    return {
      rows: [],
      error: `Agent subscription counts failed: ${commissionError.message}`,
    };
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
      referralCounts.get(String(row.user_id)) || 0,
    subscribed_count:
      subscribedCounts.get(String(row.user_id)) || 0,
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
    error: null,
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
      error: error.message,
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
      error: `Bank requests loaded, but applicant details failed: ${profileError.message}`,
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
    { data: profile, error: profileError },
    { data: commissions, error: commissionsError },
    { data: referrals, error: referralsError },
    { data: payouts, error: payoutsError },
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

  const errors = [
    profileError,
    commissionsError,
    referralsError,
    payoutsError,
  ].filter(Boolean).map((item) => item!.message);

  const { data: agentProfile, error: agentProfileError } = profile
    ? await db
        .from("profiles")
        .select("id, full_name, email, phone, role, created_at")
        .eq("id", userId)
        .maybeSingle()
    : { data: null, error: null };

  if (agentProfileError) errors.push(`Agent identity details failed: ${agentProfileError.message}`);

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

  const { data: students, error: studentsError } = referredIds.length
    ? await db
        .from("profiles")
        .select("id, full_name, email")
        .in("id", referredIds)
    : { data: [], error: null };

  if (studentsError) errors.push(`Referred student details failed: ${studentsError.message}`);

  const studentMap = new Map(
    (students || []).map((student) => [student.id, student])
  );

  const commissionsWithStudents = (commissions || []).map((commission) => ({
    ...commission,
    referred_student: studentMap.get(commission.referred_user_id) || null,
  }));

  const referralsWithStudents = (referrals || []).map((referral) => ({
    ...referral,
    referred_student: studentMap.get(referral.referred_user_id) || null,
  }));

  return {
    profile: profileWithDetails,
    commissions: commissionsWithStudents,
    referrals: referralsWithStudents,
    payouts: payouts || [],
    unpaid: commissionsWithStudents.filter((commission) => commission.status === "unpaid"),
    error: errors.length ? errors.join(" · ") : null,
  };
}

export async function listPayouts(): Promise<{
  rows: Array<Record<string, unknown>>;
  error: string | null;
}> {
  const db = client() || (await createClient());

  const { data, error } = await db
    .from("referral_payouts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return { rows: [], error: error.message };

  const rows = data || [];
  if (!rows.length) return { rows: [], error: null };

  const recipientIds = [...new Set(rows.map((row) => String(row.recipient_user_id)))];
  const { data: recipientProfiles, error: profileError } = await db
    .from("profiles")
    .select("id, full_name, email")
    .in("id", recipientIds);

  if (profileError) {
    return { rows: [], error: `Payout recipient details failed: ${profileError.message}` };
  }

  const recipientMap = new Map(
    (recipientProfiles || []).map((profile) => [String(profile.id), profile])
  );

  return {
    rows: rows.map((row) => ({
      ...row,
      profiles: recipientMap.get(String(row.recipient_user_id)) || null,
    })),
    error: null,
  };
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
      .select("user_id", { count: "exact", head: true })
      .eq("account_type", "agent"),

    db
      .from("referral_profiles")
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

  const errors = [
    agents.error,
    pendingAgents.error,
    bankRequests.error,
    commissions.error,
    payouts.error,
  ]
    .filter(Boolean)
    .map((item) => item!.message);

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
