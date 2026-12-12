import ApplyAsAgentForm from "@/components/referral/ApplyAsAgentForm";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ApplyAgentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-lg">
      <h1 className="font-heading text-2xl font-bold text-text-primary">
        Apply as an agent
      </h1>
      <ApplyAsAgentForm />
    </div>
  );
}
