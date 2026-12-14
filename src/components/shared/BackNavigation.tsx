"use client";

import { usePathname, useRouter } from "next/navigation";

export default function BackNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  if (["/dashboard", "/agent/dashboard", "/admin/dashboard"].includes(pathname)) return null;
  return <div className="mx-auto w-full max-w-7xl px-3 pt-2 sm:px-5">
    <button type="button" onClick={() => {
      if (window.history.length > 1) router.back();
      else router.push("/dashboard");
    }} className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700" aria-label="Go to previous page">
      <span aria-hidden="true" className="text-lg leading-none">←</span> Back
    </button>
  </div>;
}
