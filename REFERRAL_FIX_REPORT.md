# Referral integration FIXED report

## Build failure root cause
`completePayout` contained invalid TypeScript:
`total_paid_kobo: admin.rpc ? undefined : undefined`

## Schema alignment
SQL now includes fields used by application code:
- referral_profiles.total_paid_kobo
- referral_commissions.payout_id, paid_at
- referral_payouts.reference, awaiting_transfer status, bank_*, completed_by, completed_at, transaction_ref, receipt_path, created_by
- referral_payout_items.amount_kobo
- RPC `referral_increment_total_paid` for atomic totals
- notifications.type optional (app inserts without requiring it)

## Payment → commission
Verified and fixed:
1. `src/lib/actions/admin/payments.ts` `approvePayment` → already called `creditCommissionForApprovedPayment` (used by admin PaymentActions).
2. `src/app/actions/payments.ts` `approvePayment` → **now also** credits commission (was missing).
3. `src/app/api/flutterwave/callback/route.ts` `activate()` → **now** credits commission after successful verification (was missing).

Commission insert is idempotent via UNIQUE(payment_id) and UNIQUE(referred_user_id).

## Notifications
Uses existing `notifications(student_id, title, body, read)` columns. Removed invalid reliance on required `type`.

## Payout completion
- Marks payout paid with receipt_path, transaction_ref, completed_by, completed_at.
- Marks commissions paid + paid_at where payout_id matches.
- Increments total_paid_kobo via SECURITY DEFINER RPC (atomic).
- Concurrent complete: `.neq("status", "paid")` on payout update; second admin gets failure / no double mark when first wins.

## Install
1. Run SETUP_REFERRAL_COMPLETE.sql in Supabase.
2. Extract ZIP over project.
3. npm run build locally.
4. Ensure SUPABASE_SERVICE_ROLE_KEY on Vercel.
