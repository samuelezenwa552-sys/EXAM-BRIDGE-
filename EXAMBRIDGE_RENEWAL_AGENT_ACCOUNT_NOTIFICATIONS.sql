-- ExamBridge: separate renewal pricing and notification centre support
-- Run once in Supabase SQL Editor before deploying this update.
-- Safe to re-run; existing prices, payment records and notifications are preserved.

INSERT INTO public.settings (key, value)
VALUES ('renewal_subscription_price', COALESCE((SELECT value FROM public.settings WHERE key = 'subscription_price' LIMIT 1), '5000'))
ON CONFLICT (key) DO NOTHING;

-- The account verification flow reuses the existing referral_bank_change_requests table.
-- The admin notification bell and grouped inbox use the existing notification centre columns.
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS event_key text;

DO $$ BEGIN
  ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_audience_check;
  ALTER TABLE public.notifications ADD CONSTRAINT notifications_audience_check
    CHECK (audience IN ('student', 'agent', 'admin'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS notifications_admin_unread_idx
  ON public.notifications (student_id, read, created_at DESC)
  WHERE audience = 'admin';
