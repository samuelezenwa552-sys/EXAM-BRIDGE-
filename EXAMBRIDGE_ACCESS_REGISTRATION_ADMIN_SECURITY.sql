-- ExamBridge coordinated access, registration-name and administrator-security migration
-- Review before running in Supabase SQL Editor. Safe to re-run.
BEGIN;

-- Structured name fields while retaining full_name for all existing app screens.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS middle_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name text;

-- Agent identity columns are already used by the portal; ensure they exist.
ALTER TABLE public.referral_profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.referral_profiles ADD COLUMN IF NOT EXISTS middle_name text;
ALTER TABLE public.referral_profiles ADD COLUMN IF NOT EXISTS last_name text;
ALTER TABLE public.referral_profiles ADD COLUMN IF NOT EXISTS state text;

-- Keep the existing signup trigger behavior (including subject selections) while
-- also persisting the structured name fields from Auth signup metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sid uuid;
BEGIN
  INSERT INTO public.profiles (
    id, email, full_name, first_name, middle_name, last_name,
    phone, state_of_origin, role, status
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'first_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'middle_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    NULLIF(NEW.raw_user_meta_data->>'state_of_origin', ''),
    'student',
    'inactive'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Preserve V31's existing optional subject-selection signup behavior.
  IF to_regclass('public.student_subjects') IS NOT NULL THEN
    FOR sid IN
      SELECT elem::uuid
      FROM jsonb_array_elements_text(
        COALESCE(NEW.raw_user_meta_data->'subject_ids', '[]'::jsonb)
      ) AS subjects(elem)
    LOOP
      INSERT INTO public.student_subjects (student_id, subject_id)
      VALUES (NEW.id, sid)
      ON CONFLICT (student_id, subject_id) DO NOTHING;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- Ensure the role constraint matches the existing student/agent/admin architecture.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'agent', 'admin'));

-- Ensure the existing admin predicate is protected from caller-controlled search paths.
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

-- Database-level guard: an ordinary authenticated user cannot assign or change
-- an administrator role, even by calling Supabase directly instead of the UI.
CREATE OR REPLACE FUNCTION public.exambridge_guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role text := COALESCE(auth.role(), '');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'admin'
       AND v_actor_role <> 'service_role'
       AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only an existing administrator can create an administrator profile.'
        USING ERRCODE = '42501';
    END IF;
    -- New self-created profiles must begin as student accounts.
    IF NEW.role IS NULL THEN NEW.role := 'student'; END IF;
    IF NEW.role <> 'student'
       AND v_actor_role <> 'service_role'
       AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'New public profiles must use the student role.'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     AND v_actor_role <> 'service_role'
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You are not allowed to change account privileges.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS exambridge_guard_profile_role ON public.profiles;
CREATE TRIGGER exambridge_guard_profile_role
BEFORE INSERT OR UPDATE OF role ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.exambridge_guard_profile_role();

-- Replace any broad profile INSERT/UPDATE policies with explicit policies.
-- SELECT policies are retained. Admins can manage profiles; users can update
-- their own non-privilege fields, while the trigger above protects role changes.
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND cmd IN ('INSERT', 'UPDATE')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', p.policyname);
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS exambridge_profiles_update_self_or_admin ON public.profiles;
CREATE POLICY exambridge_profiles_update_self_or_admin
ON public.profiles FOR UPDATE
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS exambridge_profiles_insert_self_student_or_admin ON public.profiles;
CREATE POLICY exambridge_profiles_insert_self_student_or_admin
ON public.profiles FOR INSERT
WITH CHECK (
  (auth.uid() = id AND role = 'student')
  OR public.is_admin()
);

COMMIT;

-- Verification: expected role constraint, trigger and policies.
SELECT 'profiles columns' AS check_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND column_name IN ('first_name', 'middle_name', 'last_name')
ORDER BY column_name;

SELECT 'role guard trigger' AS check_name, tgname
FROM pg_trigger
WHERE tgrelid = 'public.profiles'::regclass
  AND tgname = 'exambridge_guard_profile_role'
  AND NOT tgisinternal;

SELECT policyname, cmd
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profiles'
  AND policyname LIKE 'exambridge_profiles_%'
ORDER BY policyname;
