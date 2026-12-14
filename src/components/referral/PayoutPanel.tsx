"use client";

import { useMemo, useState, useTransition } from "react";
import {
  preparePayout,
  completePayout,
  getPayoutReceiptUploadUrl,
  cancelPayout,
} from "@/lib/actions/referral/admin";
import { formatNaira } from "@/lib/data/referral/money";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

type Unpaid = {
  id: string;
  amount_kobo: number;
  referred_user_id: string;
  created_at: string;
  referred_student_name?: string;
  referred_student_email?: string;
};

export default function PayoutPanel({
  userId,
  unpaid,
}: {
  userId: string;
  unpaid: Unpaid[];
}) {
  const [selected, setSelected] = useState<string[]>(() => unpaid.map((u) => u.id));
  const [pending, start] = useTransition();
  const [payoutId, setPayoutId] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [txRef, setTxRef] = useState("");
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const total = useMemo(
    () =>
      unpaid
        .filter((u) => selected.includes(u.id))
        .reduce((s, u) => s + u.amount_kobo, 0),
    [unpaid, selected]
  );

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <div className="rounded-xl border border-primary/30 bg-primary-light/30 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-heading font-bold text-primary">Process agent payout</h2>{unpaid.length > 0 && <button type="button" className="text-xs font-semibold text-primary underline" onClick={() => setSelected(selected.length === unpaid.length ? [] : unpaid.map((u) => u.id))}>{selected.length === unpaid.length ? "Clear selection" : "Select all eligible students"}</button>}</div>
      {unpaid.length === 0 ? (
        <p className="text-sm text-text-muted">No unpaid commissions.</p>
      ) : (
        <>
          <div className="max-h-72 space-y-2 overflow-auto">
            {unpaid.map((u) => (
              <label key={u.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-white p-3 text-sm">
                <input className="mt-1 h-4 w-4" type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
                <span className="min-w-0 flex-1"><b className="block">{u.referred_student_name || "Referred student"}</b><span className="block break-all text-xs text-text-muted">{u.referred_student_email || "Email unavailable"}</span><span className="block font-mono text-[10px] text-text-muted">ID: {u.referred_user_id}</span></span>
                <span className="shrink-0 font-bold">{formatNaira(u.amount_kobo)}</span>
              </label>
            ))}
          </div>
          <p className="text-sm font-semibold">
            Selected: {selected.length} · {formatNaira(total)}
          </p>
          {!payoutId ? (
            <Button
              type="button"
              disabled={pending || selected.length === 0}
              onClick={() =>
                start(async () => {
                  const r = await preparePayout({
                    recipientUserId: userId,
                    commissionIds: selected,
                  });
                  if ("error" in r && r.error) setMsg(r.error ?? "Could not prepare payout");
                  else if ("payout" in r && r.payout) {
                    setPayoutId(r.payout.id);
                    setReference(r.payout.reference);
                    setMsg("Payout is now pending. Transfer funds, then upload the receipt to confirm payment.");
                  }
                })
              }
            >
              Process payout
            </Button>
          ) : (
            <div className="space-y-3 border-t border-border pt-3">
              <p className="text-sm">
                Reference: <strong>{reference}</strong>
              </p>
              <p className="text-xs text-text-secondary">
                Transfer the amount in your bank app, then upload the receipt and
                enter the bank transaction reference.
              </p>
              <Input
                label="Transaction reference"
                value={txRef}
                onChange={(e) => setTxRef(e.target.value)}
              />
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file || !payoutId) return;
                  setUploading(true);
                  void (async () => {
                    const meta = await getPayoutReceiptUploadUrl(
                      payoutId,
                      file.type
                    );
                    if ("error" in meta) {
                      setMsg(meta.error ?? "Could not create receipt upload URL");
                      setUploading(false);
                      return;
                    }
                    const put = await fetch(meta.signedUrl, {
                      method: "PUT",
                      headers: { "Content-Type": file.type || "application/octet-stream" },
                      body: file,
                    });
                    if (!put.ok) {
                      setMsg("Receipt upload failed");
                      setUploading(false);
                      return;
                    }
                    setReceiptPath(meta.path);
                    setUploading(false);
                    setMsg("Receipt uploaded");
                  })();
                }}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={pending || uploading || !receiptPath || !txRef}
                  onClick={() =>
                    start(async () => {
                      const r = await completePayout({
                        payoutId: payoutId!,
                        receiptPath: receiptPath!,
                        transactionRef: txRef,
                      });
                      setMsg(r.error ? r.error : "Payout completed");
                      if (!r.error) {
                        setPayoutId(null);
                        window.location.reload();
                      }
                    })
                  }
                >
                  Confirm payment and receipt
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await cancelPayout(payoutId!);
                      setPayoutId(null);
                      setMsg("Payout cancelled — commissions released");
                      window.location.reload();
                    })
                  }
                >
                  Cancel payout
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {msg && <p className="text-sm text-text-secondary">{msg}</p>}
    </div>
  );
}
