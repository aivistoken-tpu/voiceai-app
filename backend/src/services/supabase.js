import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  console.warn('⚠️  Supabase env vars missing — running in mock mode');
}

export const supabase = createClient(
  process.env.SUPABASE_URL || 'http://localhost:54321',
  process.env.SUPABASE_SERVICE_KEY || 'mock-key',
  { auth: { persistSession: false } }
);

// ── SQL schema (run once in Supabase dashboard or migrations) ─────────────
export const SCHEMA_SQL = `
-- Users (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  credits INTEGER DEFAULT 50,
  plan TEXT DEFAULT 'free',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Recordings
CREATE TABLE IF NOT EXISTS public.recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  duration_seconds INTEGER DEFAULT 0,
  file_url TEXT,
  language TEXT DEFAULT 'auto',
  status TEXT DEFAULT 'pending',  -- pending | processing | done | error
  transcription_type TEXT DEFAULT 'instant', -- instant | scheduled
  scheduled_at TIMESTAMPTZ,
  credits_used INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transcripts
CREATE TABLE IF NOT EXISTS public.transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id UUID REFERENCES public.recordings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  raw_text TEXT,
  structured JSONB,  -- {summary, actions, speakers, keywords}
  language_detected TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI analyses
CREATE TABLE IF NOT EXISTS public.analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id UUID REFERENCES public.recordings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  model TEXT NOT NULL,  -- claude | chatgpt | grok
  task TEXT NOT NULL,   -- summary | actions | sentiment | questions | polish | tldr
  result TEXT,
  credits_used INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Memory layer
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,  -- contact | action_item | preference | vocabulary | pattern
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  source_recording_id UUID REFERENCES public.recordings(id) ON DELETE SET NULL,
  confidence FLOAT DEFAULT 1.0,
  verified BOOLEAN DEFAULT FALSE,
  pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Credit transactions
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,  -- positive = earn, negative = spend
  reason TEXT NOT NULL,
  reference_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recordings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their data" ON public.profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "Users own their recordings" ON public.recordings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their transcripts" ON public.transcripts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their analyses" ON public.analyses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their memories" ON public.memories FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users own their credits" ON public.credit_transactions FOR ALL USING (auth.uid() = user_id);
`;
