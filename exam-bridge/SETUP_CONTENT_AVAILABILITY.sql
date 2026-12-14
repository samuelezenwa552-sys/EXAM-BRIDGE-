-- Exam Bridge — Content availability (global video gate + per-material hold/release)
-- Additive. Idempotent. Safe to re-run. Does NOT delete materials or storage files.
--
-- Owner: paste into Supabase SQL Editor → Run once before deploying app code that
-- depends on materials.availability / settings.videos_global.

-- ---------------------------------------------------------------------------
-- 0) One-time migration marker table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 1) Per-material availability column (nullable until backfill)
-- ---------------------------------------------------------------------------
ALTER TABLE public.materials
  ADD COLUMN IF NOT EXISTS availability text;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'materials_availability_check'
  ) THEN
    ALTER TABLE public.materials DROP CONSTRAINT materials_availability_check;
  END IF;
END $$;

ALTER TABLE public.materials
  ADD CONSTRAINT materials_availability_check
  CHECK (availability IS NULL OR availability IN ('held', 'released'));

-- ---------------------------------------------------------------------------
-- 2) ONE-TIME backfill: only runs when migration id is absent.
--    Marks all materials that existed before this feature as RELEASED so
--    existing PDFs/docs stay available. Later admin HOLD states are never
--    overwritten by re-running this file.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.schema_migrations
    WHERE id = 'content_availability_v1'
  ) THEN
    UPDATE public.materials
    SET availability = 'released'
    WHERE availability IS NULL;

    INSERT INTO public.schema_migrations (id)
    VALUES ('content_availability_v1');
  END IF;
END $$;

-- Safety net: any still-NULL rows (edge race) become released once; does not
-- touch held/released values admins already set after the marker was written.
UPDATE public.materials
SET availability = 'released'
WHERE availability IS NULL;

-- ---------------------------------------------------------------------------
-- 3) Defaults for future inserts at DB level
-- ---------------------------------------------------------------------------
ALTER TABLE public.materials
  ALTER COLUMN availability SET DEFAULT 'held';

ALTER TABLE public.materials
  ALTER COLUMN availability SET NOT NULL;

-- ---------------------------------------------------------------------------
-- 4) Global video gate — launch default HOLD
--    ON CONFLICT DO NOTHING: re-run never overwrites admin RELEASE.
-- ---------------------------------------------------------------------------
INSERT INTO public.settings (key, value)
VALUES ('videos_global', 'hold')
ON CONFLICT (key) DO NOTHING;

COMMENT ON COLUMN public.materials.availability IS
  'held | released — student access requires released; videos also require settings.videos_global=release';
