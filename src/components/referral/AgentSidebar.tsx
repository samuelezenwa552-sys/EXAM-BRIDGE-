"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const nav = [
  { href: "/agent/dashboard", label: "Agent Overview" },
  { href: "/agent/referrals", label: "My Referrals" },
  { href: "/agent/link", label: "Referral Link" },
  { href: "/agent/earnings", label: "My Earnings" },
  { href: "/agent/withdrawals", label: "Withdrawals" },
  { href: "/agent/receipts", label: "Payments & Receipts" },
  { href: "/agent/certification", label: "Certification" },
  { href: "/agent/notifications", label: "Notifications" },
  { href: "/agent/account", label: "Account Details" },
];

type Props = { mode: "mobile" | "desktop" };

export default function AgentSidebar({ mode }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = (
    <>
      {nav.map((item) => {
        const active = pathname === item.href || (item.href !== "/agent/dashboard" && pathname.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={"block break-words rounded-xl px-3 py-2.5 text-sm font-normal transition-colors " +
              (active ? "bg-white/20 text-white" : "text-white hover:bg-white/15 hover:text-white")}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
      <div className="my-2 border-t border-white/20" />
      <Link
        href="/dashboard"
        onClick={() => setOpen(false)}
        className="block break-words rounded-xl px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
      >
        Open Student Dashboard
      </Link>
    </>
  );

  if (mode === "desktop") {
    return (
      <aside className="hidden w-60 shrink-0 md:block">
        <nav aria-label="Agent navigation" className="sticky top-24 space-y-1 rounded-2xl border border-border bg-[#087A3D] text-white p-3">
          {links}
        </nav>
      </aside>
    );
  }

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label="Open agent menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-text-primary hover:bg-page"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-[110]">
          <button
            type="button"
            aria-label="Close agent menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full bg-black/50"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(50vw,320px)] min-w-[min(50vw,240px)] max-w-[320px] flex-col border-r border-emerald-900 bg-[#087A3D] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/20 px-4 py-4">
              <div>
                <p className="font-semibold text-white">Agent Menu</p>
                <p className="text-xs text-emerald-50/75">ExamBridge Portal</p>
              </div>
              <button
                type="button"
                aria-label="Close agent menu"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-lg text-white hover:bg-white/15"
              >
                ×
              </button>
            </div>
            <nav aria-label="Agent navigation" className="flex-1 space-y-1 overflow-y-auto bg-[#087A3D] p-3">
              {links}
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}
