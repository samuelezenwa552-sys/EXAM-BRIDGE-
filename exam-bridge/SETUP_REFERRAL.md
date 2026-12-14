# Referral programme setup

## 1. Run SQL
1. Open Supabase → SQL Editor
2. Paste entire SETUP_REFERRAL.sql
3. Click Run

## 2. Verify
SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'referral%';
SELECT key, value FROM public.settings WHERE key LIKE 'referral%';

## 3. Deploy app code after SQL

## 4. Smoke test
- Student opens /referrals
- Register with ?ref=CODE
- Approve payment → commission
- Admin Make payout → receipt → Complete
