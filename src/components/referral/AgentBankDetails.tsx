"use client";

import { useState } from "react";
import BankChangeForm from "@/components/referral/BankChangeForm";

type Props = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  requestStatus: string;
  reviewNote: string;
};

export default function AgentBankDetails({
  bankName,
  accountName,
  accountNumber,
  requestStatus,
  reviewNote,
}: Props) {
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const status = requestStatus.toLowerCase();
  const approved = status === "approved";
  const pending = status === "pending";
  const rejected = status === "rejected";
  const hasCurrentAccount = Boolean(bankName && accountName && accountNumber);

  return (
    <div id="bank-details" className="scroll-mt-24 border-t border-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Bank details</h2>
        {approved && (
          <button
            type="button"
            onClick={() => setShowUpdateForm((value) => !value)}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            {showUpdateForm ? "Close update" : "Account Update"}
          </button>
        )}
      </div>

      {hasCurrentAccount ? (
        <div className="mt-3 rounded-xl border border-border bg-page p-4 text-sm">
          <p className="font-semibold">{bankName}</p>
          <p className="mt-1 text-text-secondary">
            ••••{accountNumber.slice(-4)} · {accountName}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-text-secondary">No bank account has been added yet.</p>
      )}

      {approved && (
        <div role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Bank account approved</p>
          <p className="mt-1">Your current bank account is verified and approved. It remains active for payouts unless a replacement account is approved.</p>
        </div>
      )}

      {pending && (
        <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Bank verification pending</p>
          <p className="mt-1">Your replacement bank details have been submitted and are awaiting administrator approval. Your previously approved account remains active until the new account is approved.</p>
        </div>
      )}

      {rejected && (
        <div role="status" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">Bank update not approved</p>
          <p className="mt-1">{reviewNote || "Your latest bank update was rejected. You can submit corrected details below. Your previously approved account remains active."}</p>
        </div>
      )}

      {!approved && !pending && !rejected && (
        <p className="mt-2 text-sm text-text-secondary">
          Submit your bank details below. They will remain pending until an administrator reviews and approves them.
        </p>
      )}

      {(rejected || (!approved && !pending) || (approved && showUpdateForm)) && (
        <div className="mt-3 rounded-xl border border-border bg-surface p-3">
          {approved && (
            <p className="mb-2 text-sm text-text-secondary">
              Submit a replacement account for administrator verification. Your currently approved account will continue to be used until the replacement is approved.
            </p>
          )}
          <BankChangeForm />
        </div>
      )}
    </div>
  );
}
