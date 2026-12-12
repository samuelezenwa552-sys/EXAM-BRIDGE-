-- =============================================================================
-- ExamBridge — SETUP_REFERRAL_COMPLETE.sql (FIXED — matches application code)
-- Idempotent where practical. Does not drop student/payment data.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;

-- Atomic paid-total increment (used by completePayout)
CREATE OR REPLACE FUNCTION public.referral_increment_total_paid(
  p_user_id uuid,
  p_amount_kobo integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.referral_profiles
  SET
    total_paid_kobo = COALESCE(total_paid_kobo, 0) + GREATEST(COALESCE(p_amount_kobo, 0), 0),
    updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.referral_increment_total_paid(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_increment_total_paid(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.referral_increment_total_paid(uuid, integer) TO authenticated;

DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('student', 'admin', 'agent'));
EXCEPTION WHEN others THEN
  RAISE NOTICE 'profiles_role_check: %', SQLERRM;
END $$;

-- Optional type on notifications (app may omit it)
DO $$
BEGIN
  ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS type text;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'notifications.type: %', SQLERRM;
END $$;

CREATE TABLE IF NOT EXISTS public.referral_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_type text NOT NULL CHECK (account_type IN ('student', 'agent')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'rejected', 'suspended')),
  referral_code text NOT NULL UNIQUE,
  bank_name text,
  account_number text,
  account_name text,
  total_paid_kobo integer NOT NULL DEFAULT 0,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS total_paid_kobo integer NOT NULL DEFAULT 0;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS account_number text;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS account_name text;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS reviewed_by uuid;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS review_note text;

CREATE INDEX IF NOT EXISTS idx_referral_profiles_status ON public.referral_profiles(status);
CREATE INDEX IF NOT EXISTS idx_referral_profiles_code ON public.referral_profiles(referral_code);

CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'subscribed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_user_id);

CREATE TABLE IF NOT EXISTS public.referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_id uuid,
  referral_id uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  payout_id uuid,
  amount_kobo integer NOT NULL CHECK (amount_kobo >= 0),
  status text NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'reserved', 'paid', 'reversed')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id),
  UNIQUE (referred_user_id)
);

ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS payout_id uuid;
ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS referral_id uuid;
ALTER TABLE public.referral_commissions ADD COLUMN IF NOT EXISTS payment_id uuid;

CREATE INDEX IF NOT EXISTS idx_referral_commissions_referrer ON public.referral_commissions(referrer_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_commissions_payout ON public.referral_commissions(payout_id);

CREATE TABLE IF NOT EXISTS public.referral_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text,
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_kobo integer NOT NULL CHECK (amount_kobo >= 0),
  commission_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'awaiting_transfer', 'paid', 'cancelled')),
  bank_name text,
  account_number text,
  account_name text,
  receipt_path text,
  transaction_ref text,
  created_by uuid REFERENCES auth.users(id),
  completed_by uuid REFERENCES auth.users(id),
  completed_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS reference text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS account_number text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS account_name text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS receipt_path text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS transaction_ref text;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS completed_by uuid;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE public.referral_payouts ADD COLUMN IF NOT EXISTS commission_count integer DEFAULT 0;

-- Relax / recreate status check to include awaiting_transfer
DO $$
BEGIN
  ALTER TABLE public.referral_payouts DROP CONSTRAINT IF EXISTS referral_payouts_status_check;
  ALTER TABLE public.referral_payouts
    ADD CONSTRAINT referral_payouts_status_check
    CHECK (status IN ('pending', 'awaiting_transfer', 'paid', 'cancelled'));
EXCEPTION WHEN others THEN
  RAISE NOTICE 'referral_payouts_status_check: %', SQLERRM;
END $$;

CREATE TABLE IF NOT EXISTS public.referral_payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL REFERENCES public.referral_payouts(id) ON DELETE CASCADE,
  commission_id uuid NOT NULL REFERENCES public.referral_commissions(id) ON DELETE CASCADE,
  amount_kobo integer,
  UNIQUE (commission_id)
);
ALTER TABLE public.referral_payout_items ADD COLUMN IF NOT EXISTS amount_kobo integer;

CREATE TABLE IF NOT EXISTS public.referral_withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_kobo integer NOT NULL CHECK (amount_kobo >= 0),
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'approved', 'rejected', 'paid', 'cancelled')),
  note text,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity_type text,
  entity_id text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_bank_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  proposed_bank_name text NOT NULL,
  proposed_account_number text NOT NULL,
  proposed_account_name text NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bank_change_user ON public.referral_bank_change_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_bank_change_status ON public.referral_bank_change_requests(status);

INSERT INTO public.settings (key, value) VALUES
  ('referral_enabled', 'true'),
  ('referral_students_enabled', 'true'),
  ('referral_agents_enabled', 'true'),
  ('referral_agent_applications_open', 'true'),
  ('referral_commission_naira', '500'),
  ('referral_min_withdrawal_enabled', 'false'),
  ('referral_min_withdrawal_naira', '0'),
  ('referral_min_referrals_enabled', 'false'),
  ('referral_min_referrals_count', '0')
ON CONFLICT (key) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('referral-receipts', 'referral-receipts', false)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.referral_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payout_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_bank_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referral_profiles_update_own_bank" ON public.referral_profiles;
DROP POLICY IF EXISTS "referral_profiles_select_own" ON public.referral_profiles;
DROP POLICY IF EXISTS "referral_profiles_admin_all" ON public.referral_profiles;
CREATE POLICY "referral_profiles_select_own" ON public.referral_profiles
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "referral_profiles_admin_all" ON public.referral_profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referrals_select_own" ON public.referrals;
CREATE POLICY "referrals_select_own" ON public.referrals
  FOR SELECT USING (
    referrer_user_id = auth.uid() OR referred_user_id = auth.uid() OR public.is_admin()
  );
DROP POLICY IF EXISTS "referrals_admin_all" ON public.referrals;
CREATE POLICY "referrals_admin_all" ON public.referrals
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_commissions_select_own" ON public.referral_commissions;
CREATE POLICY "referral_commissions_select_own" ON public.referral_commissions
  FOR SELECT USING (referrer_user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "referral_commissions_admin_all" ON public.referral_commissions;
CREATE POLICY "referral_commissions_admin_all" ON public.referral_commissions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_payouts_select_own" ON public.referral_payouts;
CREATE POLICY "referral_payouts_select_own" ON public.referral_payouts
  FOR SELECT USING (recipient_user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "referral_payouts_admin_all" ON public.referral_payouts;
CREATE POLICY "referral_payouts_admin_all" ON public.referral_payouts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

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
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_withdrawal_select_own" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawal_select_own" ON public.referral_withdrawal_requests
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "referral_withdrawal_insert_own" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawal_insert_own" ON public.referral_withdrawal_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "referral_withdrawal_admin" ON public.referral_withdrawal_requests;
CREATE POLICY "referral_withdrawal_admin" ON public.referral_withdrawal_requests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_audit_admin" ON public.referral_audit_logs;
CREATE POLICY "referral_audit_admin" ON public.referral_audit_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "bank_change_select_own" ON public.referral_bank_change_requests;
CREATE POLICY "bank_change_select_own" ON public.referral_bank_change_requests
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "bank_change_insert_own" ON public.referral_bank_change_requests;
CREATE POLICY "bank_change_insert_own" ON public.referral_bank_change_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "bank_change_admin" ON public.referral_bank_change_requests;
CREATE POLICY "bank_change_admin" ON public.referral_bank_change_requests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_receipts_admin" ON storage.objects;
CREATE POLICY "referral_receipts_admin" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'referral-receipts' AND public.is_admin())
  WITH CHECK (bucket_id = 'referral-receipts' AND public.is_admin());

DROP POLICY IF EXISTS "referral_receipts_select_own_folder" ON storage.objects;
CREATE POLICY "referral_receipts_select_own_folder" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'referral-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

COMMIT;
