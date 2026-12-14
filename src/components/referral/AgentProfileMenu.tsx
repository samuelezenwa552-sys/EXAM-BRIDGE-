"use client";

import { useState } from "react";
import Link from "next/link";
import LogoutButton from "@/components/shared/LogoutButton";

export default function AgentProfileMenu({ initials }: { initials: string }) {
  const [open, setOpen] = useState(false);
  return <div className="relative order-4">
    <button type="button" aria-label="Open agent profile menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-white ring-2 ring-emerald-100">{initials}</button>
    {open && <>
      <button type="button" aria-label="Close profile menu" onClick={() => setOpen(false)} className="fixed inset-0 z-[110] cursor-default" />
      <div className="absolute right-0 top-12 z-[120] w-56 overflow-hidden rounded-2xl border border-emerald-100 bg-white p-2 text-slate-900 shadow-xl">
        <Link href="/agent/account" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-sm font-semibold hover:bg-emerald-50">Account details</Link>
        <div className="my-1 border-t border-slate-100" />
        <LogoutButton />
      </div>
    </>}
  </div>;
}
