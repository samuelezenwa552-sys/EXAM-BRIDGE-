-- ExamBridge notification centre upgrade
-- Run once in Supabase SQL Editor before deploying the matching application ZIP.
-- Existing notification rows remain available and are treated as student notifications.

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS event_key text;

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_audience_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_audience_check
  CHECK (audience IN ('student', 'agent', 'admin'));

CREATE INDEX IF NOT EXISTS notifications_recipient_audience_created_idx
  ON public.notifications (student_id, audience, created_at DESC);
-- Existing referral/agent status notifications were stored without an audience.
UPDATE public.notifications
SET audience = 'agent',
    action_url = CASE
      WHEN title ILIKE '%commission%' THEN '/agent/earnings'
      ELSE '/agent/dashboard'
    END
WHERE title ILIKE 'Referral commission%'
   OR title ILIKE 'Agent application%'
   OR title ILIKE 'Agent account%';

CREATE INDEX IF NOT EXISTS notifications_admin_unread_idx
  ON public.notifications (student_id, read, created_at DESC)
  WHERE audience = 'admin';

-- Keep the payout completion function aligned with the new audience-aware inbox.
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
  SET status = 'paid', receipt_path = trim(p_receipt_path), transaction_ref = trim(p_transaction_ref),
      completed_by = auth.uid(), completed_at = now()
  WHERE id = p_payout_id;
  UPDATE public.referral_withdrawal_requests
  SET status = 'paid', reviewed_by = auth.uid(), reviewed_at = now()
  WHERE payout_id = p_payout_id AND status = 'approved';
  UPDATE public.referral_commissions
  SET status = 'paid', paid_at = now()
  WHERE payout_id = p_payout_id AND status = 'reserved';
  UPDATE public.referral_profiles
  SET total_paid_kobo = coalesce(total_paid_kobo, 0) + v_payout.amount_kobo, updated_at = now()
  WHERE user_id = v_payout.recipient_user_id;

  INSERT INTO public.notifications (student_id, title, body, read, audience, action_url)
  VALUES (
    v_payout.recipient_user_id,
    'Referral commission paid',
    'Your agent commission payout of ₦' || to_char(v_payout.amount_kobo::numeric / 100, 'FM999,999,990.00') ||
      ' has been completed. Reference: ' || v_payout.reference,
    false, 'agent', '/agent/receipts'
  );
  INSERT INTO public.referral_audit_logs (actor_id, action, entity_type, entity_id, meta)
  VALUES (auth.uid(), 'payout_completed', 'referral_payout', p_payout_id,
    jsonb_build_object('amount_kobo', v_payout.amount_kobo, 'transaction_ref', trim(p_transaction_ref), 'receipt_path', trim(p_receipt_path)));
END;
$$;
REVOKE ALL ON FUNCTION public.referral_complete_payout(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_complete_payout(uuid, text, text) TO authenticated;
