-- Red Flag Detector schema. Idempotent: safe to re-run.

CREATE EXTENSION IF NOT EXISTS vector;

-- =========================================================
-- Auth.js tables (official @auth/pg-adapter schema,
-- plus FK + cascade so deleting a user cleans everything)
-- =========================================================
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  email VARCHAR(255),
  "emailVerified" TIMESTAMPTZ,
  image TEXT
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(255) NOT NULL,
  provider VARCHAR(255) NOT NULL,
  "providerAccountId" VARCHAR(255) NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at BIGINT,
  id_token TEXT,
  scope TEXT,
  session_state TEXT,
  token_type TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires TIMESTAMPTZ NOT NULL,
  "sessionToken" VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_token (
  identifier TEXT NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (identifier, token)
);

CREATE INDEX IF NOT EXISTS accounts_user_id_idx ON accounts ("userId");
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions ("userId");

-- =========================================================
-- App tables
-- =========================================================
CREATE TABLE IF NOT EXISTS analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'done', 'failed')),
  stats_json JSONB,
  report_json JSONB,
  -- target for composite FKs below (ties children to the same user)
  UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  start_ts TIMESTAMPTZ NOT NULL,
  end_ts TIMESTAMPTZ NOT NULL,
  msg_count INTEGER NOT NULL CHECK (msg_count > 0),
  text TEXT NOT NULL,
  embedding vector(384),
  FOREIGN KEY (analysis_id, user_id)
    REFERENCES analyses (id, user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE,
  pattern TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  who TEXT NOT NULL CHECK (who IN ('you', 'them', 'both')),
  quotes JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT NOT NULL,
  FOREIGN KEY (analysis_id, user_id)
    REFERENCES analyses (id, user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS usage (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  analyses_count INTEGER NOT NULL DEFAULT 0,
  questions_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)   -- also serves as the user_id index
);

-- =========================================================
-- Indexes
-- =========================================================
CREATE INDEX IF NOT EXISTS analyses_user_created_idx
  ON analyses (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS chat_sessions_user_analysis_idx
  ON chat_sessions (user_id, analysis_id);

CREATE INDEX IF NOT EXISTS findings_user_analysis_idx
  ON findings (user_id, analysis_id);

CREATE INDEX IF NOT EXISTS chat_sessions_embedding_hnsw_idx
  ON chat_sessions USING hnsw (embedding vector_cosine_ops);