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
    <div className="w-full min-w-0 space-y-4">
      <div role="tablist" aria-label="Agent information" className="flex w-full min-w-0 max-w-full gap-2 overflow-x-auto overscroll-x-contain touch-pan-x whitespace-nowrap rounded-2xl border border-emerald-100 bg-white p-2 [scrollbar-width:thin]">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={active === tab.id} onClick={() => setActive(tab.id)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold ${active === tab.id ? "bg-emerald-800 text-white" : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"}`}>
            {tab.label}
          </button>
        ))}
      </div>
      <section role="tabpanel" className="w-full min-w-0 overflow-x-hidden">{panels[active]}</section>
    </div>
  );
}
