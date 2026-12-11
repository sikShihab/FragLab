-- FragranceLab Security Hardening Migration
-- 1. Pin mutable search_path on fragrancelab_set_updated_at trigger function
-- 2. Restrict catalog_import_runs from public anonymous SELECT
-- 3. Restrict public fragrance_images reads strictly to license_status = 'permitted'
-- 4. Add email_verified column to fl_user_accounts if already initialized

CREATE OR REPLACE FUNCTION public.fragrancelab_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "Public read import runs" ON catalog_import_runs;

DROP POLICY IF EXISTS "Public read permitted images" ON fragrance_images;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'fragrance_images'
  ) THEN
    CREATE POLICY "Public read permitted images" ON fragrance_images
      FOR SELECT USING (license_status = 'permitted');
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'fl_user_accounts'
  ) THEN
    ALTER TABLE fl_user_accounts
      ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
    UPDATE fl_user_accounts
      SET email_verified = TRUE
      WHERE auth_provider = 'google' AND email_verified = FALSE;
  END IF;
END $$;
