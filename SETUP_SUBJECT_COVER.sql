-- Exam Bridge — subject cover images (additive, idempotent)
-- Run in Supabase SQL Editor after review. Does not delete data.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS cover_url text;

COMMENT ON COLUMN public.subjects.cover_url IS
  'Storage path in covers bucket, e.g. subjects/{subjectId}/{file}. Not a signed URL.';
