-- FragranceLab User Profiles & Persistent Fragrance Collection Entries
-- Extends 001_fragrancelab_schema.sql with individual user profiles,
-- shelf/decant/wishlist persistence across logout, and Supabase RLS policies.

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT,
  bio TEXT,
  preferred_climate TEXT,
  favorite_families TEXT[] NOT NULL DEFAULT '{}',
  avatar_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_fragrance_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fragrance_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('owned', 'decant', 'wishlist')),
  format TEXT NOT NULL DEFAULT 'Full Bottle'
    CHECK (format IN ('Full Bottle', 'Decant', 'Sample')),
  shelf_name TEXT NOT NULL DEFAULT 'Signature Tier',
  batch_code TEXT,
  wear_notes TEXT,
  personal_rating NUMERIC(3, 1),
  wear_count INTEGER NOT NULL DEFAULT 0,
  wear_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, fragrance_id, category)
);

CREATE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON profiles (lower(username));

CREATE INDEX IF NOT EXISTS idx_user_fragrance_entries_user_id
  ON user_fragrance_entries (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_fragrance_entries_category
  ON user_fragrance_entries (user_id, category);

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.fragrancelab_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fragrancelab_set_updated_at();

DROP TRIGGER IF EXISTS trg_user_fragrance_entries_updated_at ON user_fragrance_entries;
CREATE TRIGGER trg_user_fragrance_entries_updated_at
  BEFORE UPDATE ON user_fragrance_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.fragrancelab_set_updated_at();

-- Auto-provision profile row when a new auth user signs up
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

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, derived_username, derived_name)
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(NULLIF(profiles.display_name, ''), EXCLUDED.display_name);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_fragrance_entries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users read own profile'
  ) THEN
    CREATE POLICY "Users read own profile" ON profiles
      FOR SELECT USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users insert own profile'
  ) THEN
    CREATE POLICY "Users insert own profile" ON profiles
      FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users update own profile'
  ) THEN
    CREATE POLICY "Users update own profile" ON profiles
      FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_fragrance_entries' AND policyname = 'Users read own fragrance entries'
  ) THEN
    CREATE POLICY "Users read own fragrance entries" ON user_fragrance_entries
      FOR SELECT USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_fragrance_entries' AND policyname = 'Users insert own fragrance entries'
  ) THEN
    CREATE POLICY "Users insert own fragrance entries" ON user_fragrance_entries
      FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_fragrance_entries' AND policyname = 'Users update own fragrance entries'
  ) THEN
    CREATE POLICY "Users update own fragrance entries" ON user_fragrance_entries
      FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_fragrance_entries' AND policyname = 'Users delete own fragrance entries'
  ) THEN
    CREATE POLICY "Users delete own fragrance entries" ON user_fragrance_entries
      FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;
