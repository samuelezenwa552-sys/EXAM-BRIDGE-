"use client";

import { useTransition } from "react";
import { setAgentStatus } from "@/lib/actions/referral/admin";

export default function AgentStatusButtons({ userId }: { userId: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-1">
      {(["active", "rejected", "suspended"] as const).map((s) => (
        <button
          key={s}
          type="button"
          disabled={pending}
          className="text-[10px] px-1.5 py-0.5 rounded border border-border capitalize"
          onClick={() => start(() => { void setAgentStatus(userId, s); })}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
