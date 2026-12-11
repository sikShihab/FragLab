-- Enforce strict case-insensitive unique usernames across Supabase profiles
-- Normalizes existing handles, resolves any hypothetical case collisions,
-- adds a partial unique index on LOWER(username), hardens handle_new_user(),
-- and exposes a privacy-preserving boolean username availability RPC.

WITH ranked AS (
  SELECT
    id,
    LOWER(TRIM(username)) AS normalized_username,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(TRIM(username))
      ORDER BY updated_at ASC, id ASC
    ) AS rn
  FROM public.profiles
  WHERE username IS NOT NULL AND TRIM(username) <> ''
)
UPDATE public.profiles p
SET username = CASE
  WHEN r.rn = 1 THEN r.normalized_username
  ELSE LEFT(r.normalized_username, 27) || '_' || SUBSTR(REPLACE(p.id::text, '-', ''), 1, 4)
END
FROM ranked r
WHERE p.id = r.id
  AND p.username IS DISTINCT FROM CASE
    WHEN r.rn = 1 THEN r.normalized_username
    ELSE LEFT(r.normalized_username, 27) || '_' || SUBSTR(REPLACE(p.id::text, '-', ''), 1, 4)
  END;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_profiles_username_lower
  ON public.profiles (LOWER(username))
  WHERE username IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  derived_name TEXT;
  derived_username TEXT;
BEGIN
  derived_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), ''),
    'Collector'
  );
  derived_username := NULLIF(
    LOWER(REGEXP_REPLACE(COALESCE(NEW.raw_user_meta_data ->> 'username', ''), '[^a-zA-Z0-9_.-]', '', 'g')),
    ''
  );

  IF derived_username IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE LOWER(username) = derived_username
      AND id <> NEW.id
  ) THEN
    derived_username := NULL;
  END IF;

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, derived_username, derived_name)
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(NULLIF(profiles.display_name, ''), EXCLUDED.display_name);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_username_available(candidate_username TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean_handle TEXT;
  caller_id UUID;
BEGIN
  clean_handle := NULLIF(LOWER(TRIM(COALESCE(candidate_username, ''))), '');
  IF clean_handle IS NULL THEN
    RETURN TRUE;
  END IF;

  IF clean_handle !~ '^[a-z0-9_.-]{2,32}$' THEN
    RETURN FALSE;
  END IF;

  caller_id := auth.uid();

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE LOWER(username) = clean_handle
      AND (caller_id IS NULL OR id <> caller_id)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_username_available(TEXT) TO anon, authenticated;
