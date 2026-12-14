"use client";

import { useMemo, useState, useTransition } from "react";
import {
  preparePayout,
  completePayout,
  getPayoutReceiptUploadUrl,
  savePayoutReceipt,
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
type PendingPayout = {
  id: string;
  reference: string;
  amount_kobo: number;
  status: string;
  bank_name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  receipt_path?: string | null;
  transaction_ref?: string | null;
};

export default function PayoutPanel({
  userId,
  unpaid,
  pendingPayout,
  reserved,
}: {
  userId: string;
  unpaid: Unpaid[];
  pendingPayout?: PendingPayout | null;
  reserved?: Unpaid[];
}) {
  const [selected, setSelected] = useState<string[]>(() => unpaid.map((u) => u.id));
  const [pending, start] = useTransition();
  const [activePayout, setActivePayout] = useState<PendingPayout | null>(pendingPayout || null);
  const [txRef, setTxRef] = useState(pendingPayout?.transaction_ref || "");
  const [receiptPath, setReceiptPath] = useState<string | null>(pendingPayout?.receipt_path || null);
  const [msg, setMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const total = useMemo(
    () => unpaid.filter((u) => selected.includes(u.id)).reduce((sum, u) => sum + u.amount_kobo, 0),
    [unpaid, selected]
  );
  const reservedRows = reserved || [];

  function uploadReceipt(file: File) {
    if (!activePayout) return;
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      setMsg("Choose a PDF or image receipt.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setMsg("Receipt must be 8 MB or smaller.");
      return;
    }
    setUploading(true);
    void (async () => {
      try {
        const meta = await getPayoutReceiptUploadUrl(activePayout.id, file.type);
        if ("error" in meta) {
          setMsg(meta.error || "Could not prepare receipt upload.");
          return;
        }
        const response = await fetch(meta.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!response.ok) {
          setMsg("Receipt upload failed. Please try again.");
          return;
        }
        const saved = await savePayoutReceipt(activePayout.id, meta.path);
        if ("error" in saved) {
          setMsg(saved.error || "Receipt uploaded but could not be attached to the payout. Please upload again.");
          return;
        }
        setReceiptPath(meta.path);
        setMsg("Receipt uploaded and saved. Enter the transaction reference, then confirm payment.");
      } catch (error) {
        setMsg(error instanceof Error ? error.message : "Receipt upload failed.");
      } finally {
        setUploading(false);
      }
    })();
  }

  return (
    <div className="w-full min-w-0 space-y-4 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading font-bold text-emerald-900">Process agent payout</h2>
        {!activePayout && unpaid.length > 0 && (
          <button type="button" className="text-xs font-semibold text-emerald-800 underline" onClick={() => setSelected(selected.length === unpaid.length ? [] : unpaid.map((u) => u.id))}>
            {selected.length === unpaid.length ? "Clear selection" : "Select all eligible students"}
          </button>
        )}
      </div>

      {activePayout ? (
        <div className="w-full min-w-0 space-y-4 rounded-xl border border-amber-300 bg-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Awaiting transfer confirmation</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{activePayout.reference}</p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">Reserved</span>
          </div>
          <div className="min-w-0 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">
            <p className="font-semibold">Transfer details</p>
            <dl className="mt-2 grid min-w-0 grid-cols-[max-content,minmax(0,1fr)] gap-x-3 gap-y-1">
              <dt className="min-w-0">Bank</dt><dd className="min-w-0 break-words font-semibold">{activePayout.bank_name || "Not available"}</dd>
              <dt className="min-w-0">Account name</dt><dd className="min-w-0 break-words font-semibold">{activePayout.account_name || "Not available"}</dd>
              <dt className="min-w-0">Account number</dt><dd className="min-w-0 break-all font-semibold tabular-nums">{activePayout.account_number || "Not available"}</dd>
              <dt className="min-w-0">Amount</dt><dd className="min-w-0 break-words font-extrabold">{formatNaira(activePayout.amount_kobo)}</dd>
              <dt className="min-w-0">Students</dt><dd className="min-w-0 break-words font-semibold">{reservedRows.length || "Selected"}</dd>
            </dl>
            <p className="mt-3 text-xs text-emerald-800">These commissions remain reserved. They will only become paid after the receipt is uploaded and you confirm the transfer below.</p>
          </div>
          {reservedRows.length > 0 && <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Students included in this payout</p>
            {reservedRows.map((row) => <div key={row.id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-sm"><span className="min-w-0 flex-1"><b className="block break-words">{row.referred_student_name || "Referred student"}</b><span className="block break-all text-xs text-slate-500">{row.referred_student_email || row.referred_user_id}</span></span><b className="shrink-0">{formatNaira(row.amount_kobo)}</b></div>)}
          </div>}
          <Input label="Bank transaction reference" value={txRef} onChange={(event) => setTxRef(event.target.value)} />
          <label className="block space-y-1 text-sm font-semibold text-slate-700">
            <span>Transfer receipt (PDF or image, maximum 8 MB)</span>
            <input type="file" accept="image/*,application/pdf" onChange={(event) => { const file = event.target.files?.[0]; if (file) uploadReceipt(file); }} className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm" />
          </label>
          <p className={`text-xs font-medium ${receiptPath ? "text-emerald-700" : "text-amber-800"}`}>{receiptPath ? "Receipt saved for this payout." : "Receipt upload is required before payment can be confirmed."}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending || uploading || !receiptPath || !txRef.trim()} onClick={() => start(async () => {
              const result = await completePayout({ payoutId: activePayout.id, receiptPath: receiptPath!, transactionRef: txRef.trim() });
              if (result.error) setMsg(result.error);
              else { setMsg("Payment confirmed. The reserved commissions are now marked as paid."); window.location.reload(); }
            })}>{pending ? "Saving…" : "Confirm payment and receipt"}</Button>
            <Button type="button" variant="secondary" disabled={pending || uploading} onClick={() => start(async () => {
              const result = await cancelPayout(activePayout.id);
              if (result.error) { setMsg(result.error); return; }
              setActivePayout(null); setReceiptPath(null); setTxRef(""); setMsg("Payout cancelled. Reserved commissions have been released back to unpaid."); window.location.reload();
            })}>Cancel payout</Button>
          </div>
        </div>
      ) : unpaid.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600">No unpaid commissions are available for processing.</p>
      ) : (
        <>
          <div className="max-h-72 w-full min-w-0 space-y-2 overflow-auto overscroll-contain">
            {unpaid.map((row) => <label key={row.id} className="flex min-w-0 cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm sm:gap-3">
              <input className="mt-1 h-4 w-4" type="checkbox" checked={selected.includes(row.id)} onChange={() => setSelected((old) => old.includes(row.id) ? old.filter((id) => id !== row.id) : [...old, row.id])} />
              <span className="min-w-0 flex-1"><b className="block break-words">{row.referred_student_name || "Referred student"}</b><span className="block break-all text-xs text-slate-500">{row.referred_student_email || "Email unavailable"}</span></span>
              <b className="shrink-0">{formatNaira(row.amount_kobo)}</b>
            </label>)}
          </div>
          <p className="text-sm font-semibold text-emerald-950">Selected: {selected.length} students · {formatNaira(total)}</p>
          <Button type="button" disabled={pending || selected.length === 0} onClick={() => start(async () => {
            const result = await preparePayout({ recipientUserId: userId, commissionIds: selected });
            if ("error" in result && result.error) { setMsg(result.error); return; }
            if ("payout" in result && result.payout) {
              setActivePayout(result.payout as PendingPayout);
              setReceiptPath(result.payout.receipt_path || null);
              setTxRef(result.payout.transaction_ref || "");
              setMsg("Commissions are reserved. Complete the bank transfer, upload its receipt and confirm payment here.");
            }
          })}>{pending ? "Preparing…" : "Process selected payout"}</Button>
        </>
      )}
      {msg && <p role="status" className="text-sm text-slate-700">{msg}</p>}
    </div>
  );
}
