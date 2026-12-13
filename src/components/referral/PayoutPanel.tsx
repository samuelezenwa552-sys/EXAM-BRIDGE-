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


function PendingPayoutCard({ payout }: { payout: { id: string; reference: string | null; amount_kobo: number; status: string; created_at: string } }) {
  const [pending, start] = useTransition();
  const [txRef, setTxRef] = useState("");
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  return <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3 space-y-3">
    <div className="flex flex-wrap justify-between gap-2 text-sm">
      <div><b>{payout.reference || "Payout"}</b><p className="text-xs text-text-muted">Prepared {new Date(payout.created_at).toLocaleString("en-NG")}</p></div>
      <div className="text-right"><b>{formatNaira(payout.amount_kobo)}</b><p className="text-xs capitalize text-amber-700">{payout.status.replaceAll("_", " ")}</p></div>
    </div>
    <p className="text-xs text-text-secondary">This payout is reserved, not yet paid. Upload the bank transfer receipt after making the transfer.</p>
    <Input label="Bank transaction reference" value={txRef} onChange={(e) => setTxRef(e.target.value)} />
    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => {
      const file=e.target.files?.[0]; if(!file) return;
      if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){setMsg("Upload a JPG, PNG, WEBP or PDF receipt.");e.currentTarget.value="";return;}
      if(file.size>10*1024*1024){setMsg("Receipt must be 10 MB or smaller.");e.currentTarget.value="";return;}
      setUploading(true); void (async()=>{try{
        const meta=await getPayoutReceiptUploadUrl(payout.id,file.type);
        if("error" in meta){setMsg(meta.error||"Could not create upload URL");return;}
        const put=await fetch(meta.signedUrl,{method:"PUT",headers:{"Content-Type":file.type},body:file});
        if(!put.ok){setMsg("Receipt upload failed. Please try again.");return;}
        setReceiptPath(meta.path);setMsg("Receipt uploaded and verified. Complete payment is now available.");
      }catch{setMsg("Receipt upload failed. Check your connection and try again.");}finally{setUploading(false);}})();
    }} />
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={pending||uploading||!receiptPath||!txRef.trim()} onClick={()=>start(async()=>{
        const r=await completePayout({payoutId:payout.id,receiptPath:receiptPath!,transactionRef:txRef.trim()});
        setMsg(r.error||"Payment completed. The agent can now view the receipt.");
        if(!r.error) window.location.reload();
      })}>Approve / complete payment</Button>
      <Button type="button" variant="secondary" disabled={pending||uploading} onClick={()=>start(async()=>{
        const r=await cancelPayout(payout.id);setMsg(r.error||"Payout cancelled; commissions released.");
        if(!r.error)window.location.reload();
      })}>Cancel payout</Button>
    </div>
    {msg&&<p className="text-xs text-text-secondary">{msg}</p>}
  </div>;
}

export default function PayoutPanel({ userId, unpaid, pendingPayouts = [] }: { userId: string; unpaid: Unpaid[]; pendingPayouts?: { id: string; reference: string | null; amount_kobo: number; status: string; created_at: string }[] }) {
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
    <div className="space-y-4">
      {pendingPayouts.length > 0 && <section className="rounded-xl border border-border bg-surface p-4 space-y-3"><h3 className="font-semibold">Payouts awaiting bank transfer</h3>{pendingPayouts.map((p) => <PendingPayoutCard key={p.id} payout={p} />)}</section>}
      <div className="rounded-xl border border-primary/30 bg-primary-light/30 p-4 space-y-4">
      <h2 className="font-heading font-bold text-primary">Pay agent commission</h2>
      <p className="text-xs text-text-secondary">Process only after the agent has submitted a withdrawal request. Select all eligible students included in that requested balance. Only first confirmed subscription commissions qualify; registration alone, unconfirmed payments, paid or reserved commissions are excluded.</p>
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
                <span className="min-w-0 flex-1 text-text-secondary">
                  <span className="block truncate">{u.student_label || "Student"}</span>
                  <span className="block truncate font-mono text-[11px] text-text-muted">ID: {u.referred_user_id}</span>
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
                  if (!(["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type))) {
                    setMsg("Upload a JPG, PNG, WEBP image or PDF receipt.");
                    e.currentTarget.value = "";
                    return;
                  }
                  if (file.size > 10 * 1024 * 1024) {
                    setMsg("Receipt must be 10 MB or smaller.");
                    e.currentTarget.value = "";
                    return;
                  }
                  setUploading(true);
                  void (async () => {
                    try {
                      const meta = await getPayoutReceiptUploadUrl(payoutId, file.type);
                      if ("error" in meta) {
                        setMsg(meta.error ?? "Could not create receipt upload URL");
                        return;
                      }
                      const put = await fetch(meta.signedUrl, {
                        method: "PUT",
                        headers: { "Content-Type": file.type },
                        body: file,
                      });
                      if (!put.ok) {
                        setMsg("Receipt upload failed. Please try again.");
                        return;
                      }
                      setReceiptPath(meta.path);
                      setMsg("Receipt uploaded. Complete payment is now available.");
                    } catch {
                      setMsg("Receipt upload failed because of a network error. Please try again.");
                    } finally {
                      setUploading(false);
                    }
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
    </div>
  );
}
