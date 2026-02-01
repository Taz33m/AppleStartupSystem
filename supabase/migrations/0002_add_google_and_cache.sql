-- Migration: Add Google tokens and cache tables (replacing MongoDB)
-- Created: 2026-01-31
-- FIXED: Changed user_id from UUID to TEXT to support Clerk user IDs

-- ============================================
-- GOOGLE TOKENS TABLE
-- ============================================
DROP TABLE IF EXISTS google_tokens;

CREATE TABLE google_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  folder_id TEXT,
  folder_name TEXT,
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Unique constraint (separate from column definition)
CREATE UNIQUE INDEX idx_google_tokens_user_id ON google_tokens(user_id);

-- Enable RLS
ALTER TABLE google_tokens ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "Users can only access their own Google tokens"
  ON google_tokens
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid()::TEXT)
  WITH CHECK (user_id = auth.uid()::TEXT);

-- ============================================
-- GMAIL CACHE TABLE
-- ============================================
DROP TABLE IF EXISTS gmail_cache;

CREATE TABLE gmail_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  email_address TEXT,
  emails JSONB NOT NULL DEFAULT '[]',
  last_sync_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  total_emails INTEGER DEFAULT 0,
  unread_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Unique constraint
CREATE UNIQUE INDEX idx_gmail_cache_user_id ON gmail_cache(user_id);

-- Enable RLS
ALTER TABLE gmail_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "Users can only access their own Gmail cache"
  ON gmail_cache
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid()::TEXT)
  WITH CHECK (user_id = auth.uid()::TEXT);

-- Additional indexes
CREATE INDEX idx_gmail_cache_expires ON gmail_cache(expires_at);

-- ============================================
-- DRIVE CACHE TABLE
-- ============================================
DROP TABLE IF EXISTS drive_cache;

CREATE TABLE drive_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  folder_id TEXT NOT NULL,
  folder_name TEXT,
  files JSONB NOT NULL DEFAULT '[]',
  tree JSONB NOT NULL DEFAULT '[]',
  indexed_content JSONB NOT NULL DEFAULT '[]',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Unique constraint on user_id + folder_id combination
CREATE UNIQUE INDEX idx_drive_cache_user_folder ON drive_cache(user_id, folder_id);

-- Enable RLS
ALTER TABLE drive_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "Users can only access their own Drive cache"
  ON drive_cache
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid()::TEXT)
  WITH CHECK (user_id = auth.uid()::TEXT);

-- Additional indexes
CREATE INDEX idx_drive_cache_expires ON drive_cache(expires_at);

-- ============================================
-- UPDATE TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Add update triggers
CREATE TRIGGER update_google_tokens_updated_at
  BEFORE UPDATE ON google_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_gmail_cache_updated_at
  BEFORE UPDATE ON gmail_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_drive_cache_updated_at
  BEFORE UPDATE ON drive_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
