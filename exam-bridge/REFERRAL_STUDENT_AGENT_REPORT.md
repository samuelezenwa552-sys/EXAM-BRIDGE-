# ExamBridge — Student–Agent Referral Integration Report

## A. What was corrected / implemented

### Account model
- **One Auth user, one student profile.** Agent capability is stored only on `referral_profiles` (`account_type = agent`, `status = pending|active|rejected|suspended`).
- `signUpAgent` no longer sets `profiles.role = 'agent'`. Role remains **`student`** so CBT, materials, and student dashboard stay available.
- **Existing students** apply via `/profile/apply-agent` → `applyAsAgent` (no second `signUp`).
- **New applicants** via `/register/agent` create student Auth + pending agent application.
- Duplicate email returns a clear message to sign in and apply from the student account.
- **Service role required** for profile/referral writes; missing key returns an explicit error (no silent fallback that fails RLS).

### Security
- Removed reliance on broad self-update of `referral_profiles` (status, code, bank).
- Bank details change only via **`referral_bank_change_requests`** + admin `reviewBankChangeRequest`.
- Withdrawals require **active** referral profile status.
- Commission still credited only from **admin `approvePayment`** → `creditCommissionForApprovedPayment` (idempotent unique on payment / referred user).

### UI / routing
- Agent register form: try/catch, success message, loading reset, link for existing students.
- Middleware + agent layout gate `/agent/*` on **referral_profiles**, not `profiles.role`.
- Agent header includes **Student home** link.

### SQL
- `SETUP_REFERRAL_COMPLETE.sql` — full tables, bank-change table, tightened RLS, settings, storage policies.

## B. Preserved
- Student/admin auth, payments approve/reject, CBT, materials, existing student referral dashboard `/referrals`, commission hook on payment approval.

## C. Environment (Vercel, server-only where noted)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (**server only — required for agent applications**)
- `NEXT_PUBLIC_SITE_URL` (optional, password reset / links)

## D. Install order
1. Extract ZIP over `C:\Users\ONYEBUCHI\Desktop\exam-bridge` (keep `.env.local` / `.git`).
2. Run **SQL** in Supabase SQL Editor **before** relying on agent apply in production.
3. Confirm `SUPABASE_SERVICE_ROLE_KEY` on Vercel.
4. `npm install` && `npm run build` locally.
5. Commit, push, verify deployment.
6. Test: new agent apply, existing student apply, admin approve, student login still works.

## E. Build
Sandbox could not complete `npm run build` reliably; run locally after extract.
