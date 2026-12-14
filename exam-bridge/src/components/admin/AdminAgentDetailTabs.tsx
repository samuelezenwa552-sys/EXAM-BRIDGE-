"use client";

import { useState } from "react";
import type { ReactNode } from "react";

const tabs = [
  { id: "personal", label: "Personal information" },
  { id: "bank", label: "Payout account" },
  { id: "history", label: "Bank history" },
  { id: "payout", label: "Commission payout" },
  { id: "referrals", label: "Referrals & commissions" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export default function AdminAgentDetailTabs({
  personal, bank, history, payout, referrals,
}: {
  personal: ReactNode;
  bank: ReactNode;
  history: ReactNode;
  payout: ReactNode;
  referrals: ReactNode;
}) {
  const [active, setActive] = useState<TabId>("personal");
  const panels: Record<TabId, ReactNode> = { personal, bank, history, payout, referrals };
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Agent information" className="flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-emerald-100 bg-white p-2">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={active === tab.id} onClick={() => setActive(tab.id)}
            className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${active === tab.id ? "bg-emerald-800 text-white" : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"}`}>
            {tab.label}
          </button>
        ))}
      </div>
      <section role="tabpanel" className="min-w-0">{panels[active]}</section>
    </div>
  );
}
