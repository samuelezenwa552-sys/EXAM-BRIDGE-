import { redirect } from "next/navigation";
import BankChangeForm from "@/components/referral/BankChangeForm";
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

  const bankStatus = String(bankRequest?.status || "").toLowerCase();
  const bankApproved = bankStatus === "approved";
  const bankPending = bankStatus === "pending";
  const bankRejected = bankStatus === "rejected";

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

      <div className="border-t border-border pt-4">
        <h2 className="font-semibold">Bank details</h2>

        <p className="mt-2 text-sm">
          {agent?.bank_name || "No bank added"}
          {agent?.account_number
            ? ` · ••••${String(agent.account_number).slice(-4)}`
            : ""}
          {agent?.account_name ? ` · ${agent.account_name}` : ""}
        </p>

        {bankApproved ? (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            <p className="font-semibold">Bank account approved</p>
            <p className="mt-1">
              Your bank account has been verified and approved by the administrator.
            </p>
          </div>
        ) : bankPending ? (
          <div
            role="status"
            className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <p className="font-semibold">Bank verification pending</p>
            <p className="mt-1">
              Your bank details have been submitted successfully and are awaiting administrator approval. You will be notified when the review is complete.
            </p>
          </div>
        ) : (
          <>
            {bankRejected && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
              >
                <p className="font-semibold">Bank details not approved</p>
                <p className="mt-1">
                  {bankRequest?.review_note ||
                    "Your previous bank details were not approved. Please review and submit the correct details again."}
                </p>
              </div>
            )}

            <p className="my-2 text-sm text-text-secondary">
              {bankRejected
                ? "You can correct your bank details and submit them again for verification."
                : "Submit your bank details below. Your account will remain pending until an administrator reviews and approves it. Payouts are available after approval."}
            </p>
            <BankChangeForm />
          </>
        )}
      </div>
    </section>
  );
}
