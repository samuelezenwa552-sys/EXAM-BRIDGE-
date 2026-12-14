-- =============================================================================
-- ExamBridge — Referral & Affiliate Programme (SETUP_REFERRAL.sql)
-- Additive, idempotent. Does NOT drop existing tables or student data.
-- Run once in Supabase SQL Editor after reviewing.
-- =============================================================================

-- 0) Migration marker
CREATE TABLE IF NOT EXISTS public.schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- 1) Allow role = agent on profiles (extend check constraint)
DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'admin', 'agent'));

-- 2) Referral profiles (student + agent participants)
CREATE TABLE IF NOT EXISTS public.referral_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_type text NOT NULL CHECK (account_type IN ('student', 'agent')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active', 'rejected', 'suspended')),
  referral_code text NOT NULL UNIQUE,
  bank_name text,
  account_number text,
  account_name text,
  total_earned_kobo bigint NOT NULL DEFAULT 0,
  total_paid_kobo bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text
);

CREATE INDEX IF NOT EXISTS idx_referral_profiles_status ON public.referral_profiles(status);
CREATE INDEX IF NOT EXISTS idx_referral_profiles_code ON public.referral_profiles(referral_code);

-- 3) Referral attribution (one referred student → one referrer)
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'subscribed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referrals_no_self CHECK (referrer_user_id <> referred_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_user_id);

-- 4) Commissions (idempotent: one commission per qualifying payment)
CREATE TABLE IF NOT EXISTS public.referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  referral_id uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  status text NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'reserved', 'paid', 'cancelled')),
  payout_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  CONSTRAINT referral_commissions_payment_unique UNIQUE (payment_id),
  CONSTRAINT referral_commissions_referred_unique UNIQUE (referred_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_commissions_referrer_status
  ON public.referral_commissions(referrer_user_id, status);

-- 5) Payouts
CREATE TABLE IF NOT EXISTS public.referral_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  recipient_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  commission_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'awaiting_transfer', 'awaiting_receipt', 'paid', 'cancelled', 'failed')),
  bank_name text,
  account_number text,
  account_name text,
  transaction_ref text,
  receipt_path text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  notes text
);

CREATE TABLE IF NOT EXISTS public.referral_payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL REFERENCES public.referral_payouts(id) ON DELETE CASCADE,
  commission_id uuid NOT NULL UNIQUE REFERENCES public.referral_commissions(id) ON DELETE RESTRICT,
  amount_kobo bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Add FK from commissions.payout_id after payouts exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'referral_commissions_payout_fkey'
  ) THEN
    ALTER TABLE public.referral_commissions
      ADD CONSTRAINT referral_commissions_payout_fkey
      FOREIGN KEY (payout_id) REFERENCES public.referral_payouts(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 6) Withdrawal requests
CREATE TABLE IF NOT EXISTS public.referral_withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'under_review', 'approved', 'processing', 'paid', 'rejected', 'cancelled')),
  note text,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- 7) Audit log
CREATE TABLE IF NOT EXISTS public.referral_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8) Default settings (naira stored as whole naira in value; app converts)
INSERT INTO public.settings (key, value) VALUES
  ('referral_enabled', 'true'),
  ('referral_students_enabled', 'true'),
  ('referral_agents_enabled', 'true'),
  ('referral_agent_applications_open', 'true'),
  ('referral_commission_naira', '500'),
  ('referral_min_withdrawal_enabled', 'false'),
  ('referral_min_withdrawal_naira', '0'),
  ('referral_min_referrals_enabled', 'false'),
  ('referral_min_referrals_count', '0'),
  ('referral_partial_payouts_allowed', 'true'),
  ('referral_bulk_payouts_enabled', 'true')
ON CONFLICT (key) DO NOTHING;

-- 9) Storage bucket for payout receipts
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'referral-receipts',
  'referral-receipts',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Admin upload referral receipts" ON storage.objects;
CREATE POLICY "Admin upload referral receipts"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'referral-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "Admin update referral receipts" ON storage.objects;
CREATE POLICY "Admin update referral receipts"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'referral-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "Admin read referral receipts" ON storage.objects;
CREATE POLICY "Admin read referral receipts"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'referral-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "Owner read own referral receipt path" ON storage.objects;
CREATE POLICY "Owner read own referral receipt path"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'referral-receipts'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 10) RLS
ALTER TABLE public.referral_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payout_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referral_profiles_select_own" ON public.referral_profiles;
CREATE POLICY "referral_profiles_select_own" ON public.referral_profiles
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referral_profiles_update_own_bank" ON public.referral_profiles;
CREATE POLICY "referral_profiles_update_own_bank" ON public.referral_profiles
  FOR UPDATE USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referral_profiles_admin_all" ON public.referral_profiles;
CREATE POLICY "referral_profiles_admin_all" ON public.referral_profiles
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referrals_select_own" ON public.referrals;
CREATE POLICY "referrals_select_own" ON public.referrals
  FOR SELECT USING (referrer_user_id = auth.uid() OR referred_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referrals_admin_all" ON public.referrals;
CREATE POLICY "referrals_admin_all" ON public.referrals
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referral_commissions_select_own" ON public.referral_commissions;
CREATE POLICY "referral_commissions_select_own" ON public.referral_commissions
  FOR SELECT USING (referrer_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referral_commissions_admin_all" ON public.referral_commissions;
CREATE POLICY "referral_commissions_admin_all" ON public.referral_commissions
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referral_payouts_select_own" ON public.referral_payouts;
CREATE POLICY "referral_payouts_select_own" ON public.referral_payouts
  FOR SELECT USING (recipient_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referral_payouts_admin_all" ON public.referral_payouts;
CREATE POLICY "referral_payouts_admin_all" ON public.referral_payouts
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referral_payout_items_select" ON public.referral_payout_items;
CREATE POLICY "referral_payout_items_select" ON public.referral_payout_items
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.referral_payouts p
      WHERE p.id = payout_id AND p.recipient_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "referral_payout_items_admin" ON public.referral_payout_items;
CREATE POLICY "referral_payout_items_admin" ON public.referral_payout_items
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referral_withdrawals_own" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawals_own" ON public.referral_withdrawal_requests
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "referral_withdrawals_insert_own" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawals_insert_own" ON public.referral_withdrawal_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "referral_withdrawals_admin" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawals_admin" ON public.referral_withdrawal_requests
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "referral_audit_admin" ON public.referral_audit_logs;
CREATE POLICY "referral_audit_admin" ON public.referral_audit_logs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "referral_audit_admin_insert" ON public.referral_audit_logs;
CREATE POLICY "referral_audit_admin_insert" ON public.referral_audit_logs
  FOR INSERT WITH CHECK (public.is_admin());

-- 11) Marker
INSERT INTO public.schema_migrations (id) VALUES ('referral_programme_v1')
ON CONFLICT (id) DO NOTHING;

-- Verification helpers (run after):
-- SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'referral%';
-- SELECT key, value FROM public.settings WHERE key LIKE 'referral%';
-- SELECT conname FROM pg_constraint WHERE conrelid = 'public.profiles'::regclass AND conname LIKE '%role%';
