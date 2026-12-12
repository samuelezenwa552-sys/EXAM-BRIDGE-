-- ExamBridge: first-subscription-only agent commissions + safe multi-student payout
-- Additive/idempotent migration. Run once in Supabase SQL Editor.

-- Keep one commission per confirmed payment. Remove the older one-commission-per-student
-- constraint so the admin can optionally enable renewal commissions in the future.
ALTER TABLE public.referral_commissions
  DROP CONSTRAINT IF EXISTS referral_commissions_referred_unique;

ALTER TABLE public.referral_commissions
  ADD COLUMN IF NOT EXISTS is_first_subscription boolean NOT NULL DEFAULT false;

-- Backfill existing records: preserve one first-subscription marker per referred student.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY referred_user_id ORDER BY created_at, id) AS rn
  FROM public.referral_commissions
)
UPDATE public.referral_commissions c
SET is_first_subscription = (ranked.rn = 1)
FROM ranked
WHERE ranked.id = c.id AND c.is_first_subscription = false;

CREATE UNIQUE INDEX IF NOT EXISTS referral_commissions_one_first_per_student_idx
  ON public.referral_commissions(referred_user_id)
  WHERE is_first_subscription = true;

-- Default OFF: subsequent confirmed subscription payments do not earn commission.
INSERT INTO public.settings (key, value)
VALUES ('referral_repeat_subscription_commission_enabled', 'false')
ON CONFLICT (key) DO NOTHING;

-- Atomically reserve exactly the selected unpaid commissions into one payout batch.
-- SECURITY DEFINER avoids partially-created payouts/items when a request fails.
CREATE OR REPLACE FUNCTION public.referral_prepare_payout(
  p_recipient_user_id uuid,
  p_commission_ids uuid[]
)
RETURNS TABLE(payout_id uuid, payout_reference text, payout_amount_kobo bigint, payout_commission_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
  v_amount bigint;
  v_bank_name text;
  v_account_number text;
  v_account_name text;
  v_payout_id uuid;
  v_reference text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF p_commission_ids IS NULL OR cardinality(p_commission_ids) = 0 THEN
    RAISE EXCEPTION 'Select at least one eligible student commission';
  END IF;

  SELECT bank_name, account_number, account_name
    INTO v_bank_name, v_account_number, v_account_name
  FROM public.referral_profiles
  WHERE user_id = p_recipient_user_id AND account_type = 'agent' AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Active agent profile not found'; END IF;
  IF coalesce(v_bank_name, '') = '' OR coalesce(v_account_number, '') = '' OR coalesce(v_account_name, '') = '' THEN
    RAISE EXCEPTION 'Agent bank details are incomplete';
  END IF;

  -- Lock selected commissions and verify every requested row belongs to this agent and is unpaid.
  PERFORM 1
  FROM public.referral_commissions
  WHERE id = ANY(p_commission_ids)
    AND referrer_user_id = p_recipient_user_id
    AND status = 'unpaid'
  FOR UPDATE;

  SELECT count(*), coalesce(sum(amount_kobo), 0)
    INTO v_count, v_amount
  FROM public.referral_commissions
  WHERE id = ANY(p_commission_ids)
    AND referrer_user_id = p_recipient_user_id
    AND status = 'unpaid';

  IF v_count <> cardinality(p_commission_ids) THEN
    RAISE EXCEPTION 'One or more selected students are no longer eligible or have already been paid/reserved';
  END IF;
  IF v_count = 0 OR v_amount <= 0 THEN RAISE EXCEPTION 'No eligible commissions selected'; END IF;

  v_reference := 'PAY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  INSERT INTO public.referral_payouts (
    reference, recipient_user_id, amount_kobo, commission_count, status,
    bank_name, account_number, account_name, created_by
  ) VALUES (
    v_reference, p_recipient_user_id, v_amount, v_count, 'awaiting_transfer',
    v_bank_name, v_account_number, v_account_name, auth.uid()
  ) RETURNING id INTO v_payout_id;

  INSERT INTO public.referral_payout_items (payout_id, commission_id, amount_kobo)
  SELECT v_payout_id, c.id, c.amount_kobo
  FROM public.referral_commissions c
  WHERE c.id = ANY(p_commission_ids)
    AND c.referrer_user_id = p_recipient_user_id
    AND c.status = 'unpaid';

  UPDATE public.referral_commissions
  SET status = 'reserved', payout_id = v_payout_id
  WHERE id = ANY(p_commission_ids)
    AND referrer_user_id = p_recipient_user_id
    AND status = 'unpaid';

  RETURN QUERY SELECT v_payout_id, v_reference, v_amount, v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.referral_prepare_payout(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_prepare_payout(uuid, uuid[]) TO authenticated;

-- Make sure only one commission can exist for a particular approved payment.
-- This preserves idempotency while allowing multiple payment events per student if enabled.
CREATE UNIQUE INDEX IF NOT EXISTS referral_commissions_payment_id_unique_idx
  ON public.referral_commissions(payment_id);


-- Complete a payout in one transaction: receipt, transaction reference, payout status,
-- commission statuses, agent paid total and notification either all succeed or all roll back.
CREATE OR REPLACE FUNCTION public.referral_complete_payout(
  p_payout_id uuid,
  p_receipt_path text,
  p_transaction_ref text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payout public.referral_payouts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF coalesce(trim(p_receipt_path), '') = '' OR coalesce(trim(p_transaction_ref), '') = '' THEN
    RAISE EXCEPTION 'Receipt and transaction reference are required';
  END IF;

  SELECT * INTO v_payout
  FROM public.referral_payouts
  WHERE id = p_payout_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payout not found'; END IF;
  IF v_payout.status = 'paid' THEN RAISE EXCEPTION 'Payout already completed'; END IF;
  IF v_payout.status = 'cancelled' THEN RAISE EXCEPTION 'Payout was cancelled'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.referral_payout_items WHERE payout_id = p_payout_id) THEN
    RAISE EXCEPTION 'Payout has no student commission items';
  END IF;

  UPDATE public.referral_payouts
  SET status = 'paid', receipt_path = trim(p_receipt_path),
      transaction_ref = trim(p_transaction_ref), completed_by = auth.uid(), completed_at = now()
  WHERE id = p_payout_id;

  UPDATE public.referral_commissions
  SET status = 'paid', paid_at = now()
  WHERE payout_id = p_payout_id AND status = 'reserved';

  UPDATE public.referral_profiles
  SET total_paid_kobo = coalesce(total_paid_kobo, 0) + v_payout.amount_kobo,
      updated_at = now()
  WHERE user_id = v_payout.recipient_user_id;

  INSERT INTO public.notifications (student_id, title, body, read)
  VALUES (
    v_payout.recipient_user_id,
    'Referral Commission Paid!',
    'Your agent commission payout of ₦' || to_char(v_payout.amount_kobo::numeric / 100, 'FM999,999,990.00') || ' has been completed. Reference: ' || v_payout.reference,
    false
  );

  INSERT INTO public.referral_audit_logs (actor_id, action, entity_type, entity_id, meta)
  VALUES (auth.uid(), 'payout_completed', 'referral_payout', p_payout_id,
    jsonb_build_object('amount_kobo', v_payout.amount_kobo, 'transaction_ref', trim(p_transaction_ref), 'receipt_path', trim(p_receipt_path)));
END;
$$;

REVOKE ALL ON FUNCTION public.referral_complete_payout(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_complete_payout(uuid, text, text) TO authenticated;
