import { redirect } from "next/navigation";
import AgentBankDetails from "@/components/referral/AgentBankDetails";
import PhoneUpdateForm from "@/components/referral/PhoneUpdateForm";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AgentAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: agent }, { data: profile }, { data: bankRequest }] =
    await Promise.all([
      supabase
        .from("referral_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("profiles")
        .select("email, phone, full_name, created_at")
        .eq("id", user.id)
        .single(),
      supabase
        .from("referral_bank_change_requests")
        .select("status, created_at, review_note")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const details: [string, string | null | undefined][] = [
    ["First name", agent?.first_name],
    ["Middle name", agent?.middle_name],
    ["Last name", agent?.last_name],
    ["Email", profile?.email || user.email],
    ["Phone", profile?.phone],
    ["State", agent?.state],
    [
      "Registered",
      agent?.created_at
        ? new Date(agent.created_at).toLocaleDateString("en-NG")
        : "",
    ],
    ["Agent status", agent?.status],
    [
      "Referral code",
      agent?.status === "active"
        ? agent?.referral_code
        : "Available after admin approval",
    ],
  ];

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-5">
      <h1 className="text-2xl font-bold">Account Details</h1>

      <div className="grid gap-3 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div className="rounded-xl bg-page p-3" key={label}>
            <p className="text-xs text-text-muted">{label}</p>
            <b className="break-words">{value || "Not provided"}</b>
          </div>
        ))}
      </div>

      <div className="border-t border-border pt-4">
        <h2 className="font-semibold">Contact information</h2>
        <p className="my-1 text-sm text-text-secondary">
          Update your phone number. Identity and referral ownership fields remain protected.
        </p>
        <PhoneUpdateForm phone={profile?.phone || ""} />
      </div>

      <AgentBankDetails
        bankName={agent?.bank_name || ""}
        accountName={agent?.account_name || ""}
        accountNumber={agent?.account_number || ""}
        requestStatus={String(bankRequest?.status || "")}
        reviewNote={bankRequest?.review_note || ""}
      />
    </section>
  );
}
