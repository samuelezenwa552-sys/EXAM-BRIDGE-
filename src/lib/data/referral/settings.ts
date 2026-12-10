import { createClient } from "@/lib/supabase/server";

export type ReferralSettings = {
  enabled: boolean;
  studentsEnabled: boolean;
  agentsEnabled: boolean;
  agentApplicationsOpen: boolean;
  commissionNaira: number;
  minWithdrawalEnabled: boolean;
  minWithdrawalNaira: number;
  minReferralsEnabled: boolean;
  minReferralsCount: number;
  partialPayoutsAllowed: boolean;
  bulkPayoutsEnabled: boolean;
};

const DEFAULTS: ReferralSettings = {
  enabled: true,
  studentsEnabled: true,
  agentsEnabled: true,
  agentApplicationsOpen: true,
  commissionNaira: 500,
  minWithdrawalEnabled: false,
  minWithdrawalNaira: 0,
  minReferralsEnabled: false,
  minReferralsCount: 0,
  partialPayoutsAllowed: true,
  bulkPayoutsEnabled: true,
};

function bool(v: string | null | undefined, d: boolean) {
  if (v == null) return d;
  return v === "true" || v === "1" || v === "yes";
}

function num(v: string | null | undefined, d: number) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

export async function getReferralSettings(): Promise<ReferralSettings> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("settings")
      .select("key, value")
      .like("key", "referral_%");
    const map = new Map((data || []).map((r: { key: string; value: string }) => [r.key, r.value]));
    return {
      enabled: bool(map.get("referral_enabled"), DEFAULTS.enabled),
      studentsEnabled: bool(map.get("referral_students_enabled"), DEFAULTS.studentsEnabled),
      agentsEnabled: bool(map.get("referral_agents_enabled"), DEFAULTS.agentsEnabled),
      agentApplicationsOpen: bool(
        map.get("referral_agent_applications_open"),
        DEFAULTS.agentApplicationsOpen
      ),
      commissionNaira: num(map.get("referral_commission_naira"), DEFAULTS.commissionNaira),
      minWithdrawalEnabled: bool(
        map.get("referral_min_withdrawal_enabled"),
        DEFAULTS.minWithdrawalEnabled
      ),
      minWithdrawalNaira: num(
        map.get("referral_min_withdrawal_naira"),
        DEFAULTS.minWithdrawalNaira
      ),
      minReferralsEnabled: bool(
        map.get("referral_min_referrals_enabled"),
        DEFAULTS.minReferralsEnabled
      ),
      minReferralsCount: num(
        map.get("referral_min_referrals_count"),
        DEFAULTS.minReferralsCount
      ),
      partialPayoutsAllowed: bool(
        map.get("referral_partial_payouts_allowed"),
        DEFAULTS.partialPayoutsAllowed
      ),
      bulkPayoutsEnabled: bool(
        map.get("referral_bulk_payouts_enabled"),
        DEFAULTS.bulkPayoutsEnabled
      ),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function nairaToKobo(naira: number): number {
  return Math.round(naira * 100);
}

export function koboToNaira(kobo: number): number {
  return Math.round(kobo) / 100;
}

export function formatNaira(kobo: number): string {
  return `₦${koboToNaira(kobo).toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
