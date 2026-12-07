-- Exam Bridge — allow document material types (additive, idempotent)
-- Extends materials.type CHECK without dropping the table or data.

-- Drop prior CHECK constraints on materials.type if present
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'materials'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%type%'
  LOOP
    EXECUTE format('ALTER TABLE public.materials DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.materials
  ADD CONSTRAINT materials_type_check
  CHECK (
    type IN (
      'video',
      'pdf',
      'image',
      'summary_image',
      'document'
    )
  );

COMMENT ON CONSTRAINT materials_type_check ON public.materials IS
  'video|pdf|image|summary_image|document (Office/docs live as document)';
