-- ExamBridge V32: subsequent subscription commissions and referral settings.
-- Safe additive migration. Review and run once in the Supabase SQL editor.

INSERT INTO public.settings (key, value)
VALUES ('referral_subsequent_subscription_commission', 'false')
ON CONFLICT (key) DO NOTHING;

-- Keep payment_id as the idempotency key (one commission per approved payment),
-- while allowing multiple qualifying subscriptions from the same referred student.
ALTER TABLE public.referral_commissions
  DROP CONSTRAINT IF EXISTS referral_commissions_referred_unique;

-- Older installations may have generated the default PostgreSQL constraint name.
ALTER TABLE public.referral_commissions
  DROP CONSTRAINT IF EXISTS referral_commissions_referred_user_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS referral_commissions_payment_id_unique_idx
  ON public.referral_commissions (payment_id)
  WHERE payment_id IS NOT NULL;

INSERT INTO public.schema_migrations (id)
VALUES ('V32_subsequent_subscription_commissions')
ON CONFLICT (id) DO NOTHING;
