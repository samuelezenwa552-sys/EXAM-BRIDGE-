-- ExamBridge Independent Agent Portal migration
-- Run once in Supabase SQL Editor after backing up the project.
-- Non-destructive: extends existing referral structures; does not reset student/payment data.
BEGIN;

-- Create referral tables if a previous referral setup was only partially applied.
CREATE TABLE IF NOT EXISTS public.referral_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_type text NOT NULL DEFAULT 'agent' CHECK(account_type IN ('student','agent')),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','rejected','suspended')),
  referral_code text NOT NULL UNIQUE,
  bank_name text, account_number text, account_name text,
  total_paid_kobo integer NOT NULL DEFAULT 0,
  reviewed_by uuid REFERENCES auth.users(id), reviewed_at timestamptz, review_note text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'registered' CHECK(status IN ('registered','subscribed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_id uuid UNIQUE,
  referral_id uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  payout_id uuid,
  amount_kobo integer NOT NULL CHECK(amount_kobo>=0),
  status text NOT NULL DEFAULT 'unpaid' CHECK(status IN ('unpaid','reserved','paid','reversed')),
  paid_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(referred_user_id)
);
CREATE TABLE IF NOT EXISTS public.referral_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reference text,
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_kobo integer NOT NULL CHECK(amount_kobo>=0), commission_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','awaiting_transfer','paid','cancelled')),
  bank_name text, account_number text, account_name text, receipt_path text, transaction_ref text,
  created_by uuid REFERENCES auth.users(id), completed_by uuid REFERENCES auth.users(id),
  completed_at timestamptz, paid_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.referral_payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL REFERENCES public.referral_payouts(id) ON DELETE CASCADE,
  commission_id uuid NOT NULL REFERENCES public.referral_commissions(id) ON DELETE CASCADE,
  amount_kobo integer, UNIQUE(commission_id)
);
CREATE TABLE IF NOT EXISTS public.referral_withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_kobo integer NOT NULL CHECK(amount_kobo>=0),
  status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','rejected','paid','cancelled')),
  note text, reviewed_by uuid REFERENCES auth.users(id), reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.referral_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid,
  action text NOT NULL, entity_type text, entity_id text, meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.referral_bank_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  proposed_bank_name text NOT NULL, proposed_account_number text NOT NULL,
  proposed_account_name text NOT NULL, reason text,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  reviewed_by uuid REFERENCES auth.users(id), reviewed_at timestamptz, review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin');
$$;

-- Keep identity roles separate from agent membership.
ALTER TABLE public.referral_profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS middle_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS state text;

-- Existing account/profile fields remain the source of email and phone.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS state_of_origin text;

-- Ensure agent membership has the expected status/account constraints.
DO $$ BEGIN
  ALTER TABLE public.referral_profiles DROP CONSTRAINT IF EXISTS referral_profiles_account_type_check;
  ALTER TABLE public.referral_profiles ADD CONSTRAINT referral_profiles_account_type_check
    CHECK (account_type IN ('student','agent'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.referral_profiles DROP CONSTRAINT IF EXISTS referral_profiles_status_check;
  ALTER TABLE public.referral_profiles ADD CONSTRAINT referral_profiles_status_check
    CHECK (status IN ('pending','active','rejected','suspended'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_referral_profiles_agent_state
  ON public.referral_profiles(state) WHERE account_type='agent';
CREATE INDEX IF NOT EXISTS idx_referral_profiles_agent_status_created
  ON public.referral_profiles(status, created_at DESC) WHERE account_type='agent';
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_created
  ON public.referrals(referrer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commissions_referrer_status
  ON public.referral_commissions(referrer_user_id,status);

-- A user may have only one open withdrawal request at a time.
-- Tighten the paid-total function: never callable by an ordinary authenticated user.
CREATE OR REPLACE FUNCTION public.referral_increment_total_paid(
  p_user_id uuid, p_amount_kobo integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF p_amount_kobo IS NULL OR p_amount_kobo <= 0 THEN
    RAISE EXCEPTION 'Invalid payout amount';
  END IF;
  UPDATE public.referral_profiles
  SET total_paid_kobo=COALESCE(total_paid_kobo,0)+p_amount_kobo, updated_at=now()
  WHERE user_id=p_user_id AND account_type='agent';
  IF NOT FOUND THEN RAISE EXCEPTION 'Agent profile not found'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.referral_increment_total_paid(uuid,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.referral_increment_total_paid(uuid,integer) TO service_role;

-- Atomic withdrawal reservation request. Amount is derived from commissions in the DB,
-- never accepted from the browser.
CREATE OR REPLACE FUNCTION public.request_agent_withdrawal(p_note text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_user uuid := auth.uid(); v_amount bigint; v_id uuid; v_min numeric := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  IF NOT EXISTS (SELECT 1 FROM public.referral_profiles
                 WHERE user_id=v_user AND account_type='agent' AND status='active') THEN
    RAISE EXCEPTION 'Only approved active agents can request withdrawals';
  END IF;
  IF EXISTS (SELECT 1 FROM public.referral_withdrawal_requests
             WHERE user_id=v_user AND status IN ('requested','approved')) THEN
    RAISE EXCEPTION 'You already have an open withdrawal request';
  END IF;
  SELECT COALESCE(SUM(amount_kobo),0) INTO v_amount
  FROM public.referral_commissions
  WHERE referrer_user_id=v_user AND status='unpaid';
  IF v_amount <= 0 THEN RAISE EXCEPTION 'No unpaid commission balance'; END IF;
  BEGIN
    SELECT COALESCE(value::numeric,0) INTO v_min
    FROM public.settings WHERE key='referral_min_withdrawal_naira';
  EXCEPTION WHEN others THEN v_min := 0; END;
  IF v_amount < (v_min*100) THEN RAISE EXCEPTION 'Minimum withdrawal requirement has not been met'; END IF;
  IF EXISTS (SELECT 1 FROM public.settings WHERE key='referral_min_referrals_enabled' AND lower(value::text) IN ('true','"true"')) THEN
    IF (SELECT COUNT(*) FROM public.referral_commissions WHERE referrer_user_id=v_user) <
       COALESCE((SELECT NULLIF(trim(both '"' from value::text),'')::integer FROM public.settings WHERE key='referral_min_referrals_count'),0) THEN
      RAISE EXCEPTION 'Minimum successful referral requirement has not been met';
    END IF;
  END IF;
  INSERT INTO public.referral_withdrawal_requests(user_id,amount_kobo,status,note)
  VALUES(v_user,v_amount::integer,'requested',NULLIF(trim(COALESCE(p_note,'')),''))
  RETURNING id INTO v_id;
  RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.request_agent_withdrawal(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_agent_withdrawal(text) TO authenticated, service_role;

-- Referral profile: agents can read their own application/profile only.
ALTER TABLE public.referral_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referral_profiles_select_own ON public.referral_profiles;
CREATE POLICY referral_profiles_select_own ON public.referral_profiles
  FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS referral_profiles_admin_all ON public.referral_profiles;
CREATE POLICY referral_profiles_admin_all ON public.referral_profiles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
-- No client INSERT/UPDATE/DELETE policy for ordinary users. Trusted server actions use service_role.

DROP POLICY IF EXISTS eb_referral_profile_write_guard ON public.referral_profiles;
CREATE POLICY eb_referral_profile_write_guard ON public.referral_profiles AS RESTRICTIVE
  FOR ALL TO authenticated
  USING(public.is_admin() OR user_id=auth.uid())
  WITH CHECK(public.is_admin());

-- Withdrawal rows are readable by their owner; creation uses the atomic RPC.
ALTER TABLE public.referral_withdrawal_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referral_withdrawal_insert_own ON public.referral_withdrawal_requests;
DROP POLICY IF EXISTS referral_withdrawal_select_own ON public.referral_withdrawal_requests;
DROP POLICY IF EXISTS referral_withdrawal_admin ON public.referral_withdrawal_requests;
CREATE POLICY referral_withdrawal_select_own ON public.referral_withdrawal_requests
  FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.is_admin());
CREATE POLICY referral_withdrawal_admin ON public.referral_withdrawal_requests
  FOR ALL TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());

DROP POLICY IF EXISTS eb_withdrawal_write_guard ON public.referral_withdrawal_requests;
CREATE POLICY eb_withdrawal_write_guard ON public.referral_withdrawal_requests AS RESTRICTIVE
  FOR ALL TO authenticated
  USING(public.is_admin() OR user_id=auth.uid())
  WITH CHECK(public.is_admin());

-- Bank-change requests: clients may not insert privileged review fields directly.
ALTER TABLE public.referral_bank_change_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bank_change_insert_own ON public.referral_bank_change_requests;
DROP POLICY IF EXISTS bank_change_select_own ON public.referral_bank_change_requests;
DROP POLICY IF EXISTS bank_change_admin ON public.referral_bank_change_requests;
CREATE POLICY bank_change_select_own ON public.referral_bank_change_requests
  FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.is_admin());
CREATE POLICY bank_change_admin ON public.referral_bank_change_requests
  FOR ALL TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());

-- Enable and harden RLS on the full referral data model. Restrictive policies
-- ensure an older permissive policy cannot grant cross-user access.
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eb_referrals_owner_read ON public.referrals;
CREATE POLICY eb_referrals_owner_read ON public.referrals FOR SELECT TO authenticated
  USING(referrer_user_id=auth.uid() OR referred_user_id=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS eb_referrals_write_admin ON public.referrals;
CREATE POLICY eb_referrals_write_admin ON public.referrals AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.is_admin() OR referrer_user_id=auth.uid())
  WITH CHECK(public.is_admin());

ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eb_commissions_owner_read ON public.referral_commissions;
CREATE POLICY eb_commissions_owner_read ON public.referral_commissions FOR SELECT TO authenticated
  USING(referrer_user_id=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS eb_commissions_write_admin ON public.referral_commissions;
CREATE POLICY eb_commissions_write_admin ON public.referral_commissions AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.is_admin() OR referrer_user_id=auth.uid())
  WITH CHECK(public.is_admin());

ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eb_payouts_owner_read ON public.referral_payouts;
CREATE POLICY eb_payouts_owner_read ON public.referral_payouts FOR SELECT TO authenticated
  USING(recipient_user_id=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS eb_payouts_write_admin ON public.referral_payouts;
CREATE POLICY eb_payouts_write_admin ON public.referral_payouts AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.is_admin() OR recipient_user_id=auth.uid())
  WITH CHECK(public.is_admin());

ALTER TABLE public.referral_payout_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eb_payout_items_owner_read ON public.referral_payout_items;
CREATE POLICY eb_payout_items_owner_read ON public.referral_payout_items FOR SELECT TO authenticated
  USING(public.is_admin() OR EXISTS(
    SELECT 1 FROM public.referral_payouts p
    WHERE p.id=payout_id AND p.recipient_user_id=auth.uid()));
DROP POLICY IF EXISTS eb_payout_items_write_admin ON public.referral_payout_items;
CREATE POLICY eb_payout_items_write_admin ON public.referral_payout_items AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.is_admin()) WITH CHECK(public.is_admin());

ALTER TABLE public.referral_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eb_audit_admin_only ON public.referral_audit_logs;
CREATE POLICY eb_audit_admin_only ON public.referral_audit_logs AS RESTRICTIVE FOR ALL TO authenticated
  USING(public.is_admin()) WITH CHECK(public.is_admin());

DROP POLICY IF EXISTS eb_bank_change_write_guard ON public.referral_bank_change_requests;
CREATE POLICY eb_bank_change_write_guard ON public.referral_bank_change_requests AS RESTRICTIVE
  FOR ALL TO authenticated
  USING(public.is_admin() OR user_id=auth.uid())
  WITH CHECK(public.is_admin());

-- Ensure private receipt bucket exists. Existing object policies are replaced narrowly.
INSERT INTO storage.buckets(id,name,public)
VALUES('referral-receipts','referral-receipts',false)
ON CONFLICT(id) DO UPDATE SET public=false;
DROP POLICY IF EXISTS referral_receipts_admin ON storage.objects;
CREATE POLICY referral_receipts_admin ON storage.objects
  FOR ALL TO authenticated
  USING(bucket_id='referral-receipts' AND public.is_admin())
  WITH CHECK(bucket_id='referral-receipts' AND public.is_admin());
DROP POLICY IF EXISTS referral_receipts_select_own_folder ON storage.objects;
CREATE POLICY referral_receipts_select_own_folder ON storage.objects
  FOR SELECT TO authenticated
  USING(bucket_id='referral-receipts' AND (storage.foldername(name))[1]=auth.uid()::text);

-- Ensure expected referral settings exist without overwriting current values.
INSERT INTO public.settings(key,value) VALUES
 ('referral_enabled','true'),
 ('referral_agents_enabled','true'),
 ('referral_agent_applications_open','true')
ON CONFLICT(key) DO NOTHING;

COMMIT;
