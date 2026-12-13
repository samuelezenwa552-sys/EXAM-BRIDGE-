"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setAgentStatus } from "@/lib/actions/referral/admin";
import { useToast } from "@/components/ui/Toast";

type AgentStatus = "active" | "rejected" | "suspended";

const LABELS: Record<AgentStatus, string> = {
  active: "Approve agent",
  rejected: "Reject application",
  suspended: "Suspend agent",
};

const SUCCESS_MESSAGES: Record<AgentStatus, string> = {
  active: "Agent approved",
  rejected: "Agent rejected",
  suspended: "Agent suspended",
};

export default function AgentStatusButtons({ userId }: { userId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, setPending] = useState(false);
  const [activeAction, setActiveAction] = useState<AgentStatus | null>(null);

  async function handleStatus(status: AgentStatus) {
    if (pending) return;

    setPending(true);
    setActiveAction(status);

    try {
      const result = await setAgentStatus(userId, status);

      if (result && "error" in result && result.error) {
        showToast(result.error, "error");
        return;
      }

      if (result && "success" in result && result.success) {
        showToast(SUCCESS_MESSAGES[status], "success");
        router.refresh();
        return;
      }

      showToast("Unexpected response from server", "error");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to update agent status";
      showToast(message, "error");
    } finally {
      setPending(false);
      setActiveAction(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-1 items-center">
      {(["active", "rejected", "suspended"] as const).map((status) => (
        <button
          key={status}
          type="button"
          disabled={pending}
          aria-busy={pending && activeAction === status}
          className={`text-[11px] px-2.5 py-1.5 rounded-lg border font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-page ${status === "active" ? "border-green-300 text-green-800 bg-green-50" : status === "rejected" ? "border-red-200 text-red-700" : "border-border text-text-secondary"}`}
          onClick={() => void handleStatus(status)}
        >
          {pending && activeAction === status ? "…" : LABELS[status]}
        </button>
      ))}
    </div>
  );
}
