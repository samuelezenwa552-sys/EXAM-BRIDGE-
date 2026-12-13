"use client";

import { useEffect } from "react";

export default function ReferralAdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin referral management error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl p-6">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
        <h2 className="font-semibold text-lg">Referral management could not load</h2>
        <p className="mt-2 text-sm break-words">
          {error.message || "An unexpected database or server error occurred."}
        </p>
        <p className="mt-2 text-xs">
          No application has been approved or changed by this failed page load.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-4 rounded-lg bg-red-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
