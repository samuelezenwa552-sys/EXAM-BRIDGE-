"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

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
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const links = (
    <>
      {nav.map((item) => {
        const active = pathname === item.href || (item.href !== "/agent/dashboard" && pathname.startsWith(item.href + "/"));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={"block min-w-0 break-words rounded-xl px-3 py-3 text-sm font-medium transition-colors " +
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
        className="block min-w-0 break-words rounded-xl px-3 py-3 text-sm font-semibold text-white hover:bg-white/15"
      >
        Open Student Dashboard
      </Link>
    </>
  );

  if (mode === "desktop") {
    return (
      <aside className="hidden w-60 shrink-0 md:block">
        <nav aria-label="Agent navigation" className="sticky top-24 space-y-1 rounded-2xl border border-border bg-[#087A3D] p-3 text-white">
          {links}
        </nav>
      </aside>
    );
  }

  const mobileMenu = open && mounted ? createPortal(
    <div className="fixed inset-0 z-[9999] md:hidden" data-agent-menu-overlay>
      <button
        type="button"
        aria-label="Close agent menu"
        onClick={() => setOpen(false)}
        className="absolute inset-0 h-full w-full bg-black/60"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Agent Menu"
        className="absolute inset-y-0 left-0 flex w-[min(50vw,320px)] min-w-0 flex-col overflow-hidden border-r border-emerald-900 bg-[#087A3D] text-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/20 px-3 py-4">
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold text-white">Agent Menu</p>
            <p className="break-words text-xs text-emerald-50/80">ExamBridge Portal</p>
          </div>
          <button
            type="button"
            aria-label="Close agent menu"
            onClick={() => setOpen(false)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-2xl text-white hover:bg-white/15"
          >
            ×
          </button>
        </div>
        <nav aria-label="Agent navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain bg-[#087A3D] p-2">
          {links}
        </nav>
      </aside>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <div className="md:hidden">
        <button
          type="button"
          aria-label="Open agent menu"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-text-primary hover:bg-page"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
      {mobileMenu}
    </>
  );
}
