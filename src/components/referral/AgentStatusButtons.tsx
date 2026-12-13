"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setAgentStatus } from "@/lib/actions/referral/admin";
import { useToast } from "@/components/ui/Toast";

type AgentStatus = "active" | "rejected" | "suspended";

export default function AgentStatusButtons({ userId, status }: { userId: string; status: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, setPending] = useState(false);
  async function handleStatus(next: AgentStatus) {
    if (pending) return;
    const message = next === "active" ? "Approve this agent application?" : next === "rejected" ? "Reject this agent application?" : "Suspend this agent account?";
    if (!window.confirm(message)) return;
    setPending(true);
    try {
      const result = await setAgentStatus(userId, next);
      if (result && "error" in result && result.error) showToast(result.error, "error");
      else { showToast(next === "active" ? "Agent approved" : next === "rejected" ? "Agent rejected" : "Agent suspended", "success"); router.refresh(); }
    } catch (err) { showToast(err instanceof Error ? err.message : "Failed to update agent status", "error"); }
    finally { setPending(false); }
  }
  return <div className="flex flex-wrap gap-2">
    {status === "pending" && <><button disabled={pending} onClick={() => void handleStatus("active")} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Saving…" : "Approve application"}</button><button disabled={pending} onClick={() => void handleStatus("rejected")} className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-50">Reject</button></>}
    {status === "active" && <><span className="rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">Agent approved</span><button disabled={pending} onClick={() => void handleStatus("suspended")} className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-50">Suspend agent</button></>}
    {(status === "rejected" || status === "suspended") && <><span className="rounded-lg border border-border px-3 py-2 text-sm capitalize">{status}</span><button disabled={pending} onClick={() => void handleStatus("active")} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Reapprove agent</button></>}
  </div>;
}
