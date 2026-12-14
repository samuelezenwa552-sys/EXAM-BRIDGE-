-- ExamBridge communications and notification inbox compatibility migration.
-- Run this in Supabase SQL Editor before deploying the matching application update.
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS event_key text;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_audience_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_audience_check
  CHECK (audience IN ('student', 'agent', 'admin'));
CREATE INDEX IF NOT EXISTS notifications_recipient_audience_created_idx
  ON public.notifications (student_id, audience, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_admin_unread_idx
  ON public.notifications (student_id, read, created_at DESC)
  WHERE audience = 'admin';
