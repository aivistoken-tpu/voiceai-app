-- ============================================================
-- VoiceAI Database Schema
-- Run this ONCE in Supabase Dashboard → SQL Editor
-- ============================================================

-- Users profile (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT,
  display_name  TEXT,
  credits       INTEGER DEFAULT 50,
  plan          TEXT DEFAULT 'free',   -- free | pro | business | enterprise
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Recordings
CREATE TABLE IF NOT EXISTS public.recordings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title               TEXT NOT NULL,
  duration_seconds    INTEGER DEFAULT 0,
  file_url            TEXT,
  language            TEXT DEFAULT 'auto',
  status              TEXT DEFAULT 'pending',       -- pending | processing | scheduled | done | error
  transcription_type  TEXT DEFAULT 'instant',       -- instant | scheduled
  scheduled_at        TIMESTAMPTZ,
  credits_used        INTEGER DEFAULT 0,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Transcripts
CREATE TABLE IF NOT EXISTS public.transcripts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id      UUID REFERENCES public.recordings(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  raw_text          TEXT,
  structured        JSONB,          -- {summary, action_items, decisions, keywords, participants}
  language_detected TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- AI analyses (per-task results)
CREATE TABLE IF NOT EXISTS public.analyses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id  UUID REFERENCES public.recordings(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  model         TEXT NOT NULL,    -- claude | chatgpt | grok
  task          TEXT NOT NULL,    -- summary | actions | sentiment | questions | polish | tldr
  result        TEXT,
  credits_used  INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Memory layer — core data flywheel
CREATE TABLE IF NOT EXISTS public.memories (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type                TEXT NOT NULL,   -- contact | action_item | preference | vocabulary | pattern
  key                 TEXT NOT NULL,
  value               JSONB NOT NULL,
  source_recording_id UUID REFERENCES public.recordings(id) ON DELETE SET NULL,
  confidence          FLOAT DEFAULT 1.0,
  verified            BOOLEAN DEFAULT FALSE,
  pinned              BOOLEAN DEFAULT FALSE,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Credit transaction ledger
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount        INTEGER NOT NULL,     -- positive = earned, negative = spent
  reason        TEXT NOT NULL,
  reference_id  UUID,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── Indexes ───────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_recordings_user    ON public.recordings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transcripts_rec    ON public.transcripts(recording_id);
CREATE INDEX IF NOT EXISTS idx_memories_user_type ON public.memories(user_id, type);
CREATE INDEX IF NOT EXISTS idx_credits_user       ON public.credit_transactions(user_id, created_at DESC);

-- ── Row Level Security ────────────────────────────────────────────────────
ALTER TABLE public.profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recordings         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Each user can only see and modify their own data
CREATE POLICY "Users own their profile"      ON public.profiles            FOR ALL USING (auth.uid() = id);
CREATE POLICY "Users own their recordings"   ON public.recordings          FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their transcripts"  ON public.transcripts         FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their analyses"     ON public.analyses            FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their memories"     ON public.memories            FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their credits"      ON public.credit_transactions FOR ALL USING (auth.uid() = user_id);

-- ── Auto-create profile on signup ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, credits)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    50
  );
  -- Log welcome bonus
  INSERT INTO public.credit_transactions (user_id, amount, reason)
  VALUES (NEW.id, 50, 'welcome_bonus');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── Done ──────────────────────────────────────────────────────────────────
-- Storage: Remember to create a bucket named "recordings" and set it to Public
-- in Supabase Dashboard → Storage
