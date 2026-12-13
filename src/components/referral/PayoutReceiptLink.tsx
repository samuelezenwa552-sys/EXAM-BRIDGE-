"use client";

import { useState } from "react";
import { getMyPayoutReceiptUrl } from "@/lib/actions/referral/core";

export default function PayoutReceiptLink({ payoutId }: { payoutId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function openReceipt() {
    setLoading(true); setError("");
    try {
      const result = await getMyPayoutReceiptUrl(payoutId);
      if ("error" in result) setError(result.error || "Receipt unavailable");
      else if ("url" in result && result.url) window.open(result.url, "_blank", "noopener,noreferrer");
    } catch { setError("Could not open receipt"); }
    finally { setLoading(false); }
  }
  return <div className="mt-1"><button type="button" onClick={() => void openReceipt()} disabled={loading} className="text-xs font-semibold text-primary underline disabled:opacity-50">{loading ? "Opening…" : "View payment receipt"}</button>{error&&<p className="text-xs text-error">{error}</p>}</div>;
}
