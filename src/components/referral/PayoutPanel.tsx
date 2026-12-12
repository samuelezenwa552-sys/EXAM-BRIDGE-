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
  student_label?: string;
  created_at: string;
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
      <h2 className="font-heading font-bold text-primary">Pay agent commission</h2>
      <p className="text-xs text-text-secondary">Select the students whose first subscription payment was confirmed. Registration alone and unconfirmed payments are not eligible. Already paid or reserved commissions cannot be selected.</p>
      {unpaid.length === 0 ? (
        <p className="text-sm text-text-muted">No unpaid commissions.</p>
      ) : (
        <>
          <div className="flex justify-end"><button type="button" className="text-xs text-primary underline" onClick={() => setSelected(selected.length === unpaid.length ? [] : unpaid.map((u) => u.id))}>{selected.length === unpaid.length ? "Clear selection" : "Select all eligible students"}</button></div>
          <ul className="space-y-2 max-h-48 overflow-auto">
            {unpaid.map((u) => (
              <li key={u.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selected.includes(u.id)}
                  onChange={() => toggle(u.id)}
                />
                <span className="flex-1 truncate text-text-secondary">
                  {u.student_label || `${u.referred_user_id.slice(0, 8)}…`}
                </span>
                <span className="font-medium">{formatNaira(u.amount_kobo)}</span>
              </li>
            ))}
          </ul>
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
                    setMsg("Payout prepared. Transfer funds, then upload receipt.");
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
                  Complete payment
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
