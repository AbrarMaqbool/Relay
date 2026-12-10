-- Relay Initial Database Schema (Module 2)
-- Source of truth: docs/PRD.md Section 9
-- Target: Supabase-hosted PostgreSQL (or standard PostgreSQL 14+)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(16) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  host_token_hash TEXT NOT NULL,
  session_mode VARCHAR(20) NOT NULL DEFAULT 'polls_and_qa',
  allow_anonymous_joining BOOLEAN NOT NULL DEFAULT TRUE,
  show_results_automatically BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  CONSTRAINT uq_sessions_code UNIQUE (code),
  CONSTRAINT chk_sessions_mode CHECK (session_mode IN ('polls_and_qa', 'polls_only', 'qa_only')),
  CONSTRAINT chk_sessions_status CHECK (status IN ('draft', 'active', 'closed', 'completed'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions (status);
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions (created_at DESC);

-- 2. Participants
CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  display_name VARCHAR(80),
  participant_token_hash TEXT NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ,
  CONSTRAINT uq_participants_session_token UNIQUE (session_id, participant_token_hash)
);

CREATE INDEX IF NOT EXISTS idx_participants_session_id ON participants (session_id);

-- 3. Polls
CREATE TABLE IF NOT EXISTS polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  correct_answer_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  correct_option_id UUID,
  response_timer_seconds INTEGER,
  anonymous_responses BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_polls_status CHECK (status IN ('draft', 'published', 'closed')),
  CONSTRAINT chk_polls_timer_non_negative CHECK (response_timer_seconds IS NULL OR response_timer_seconds >= 0)
);

CREATE INDEX IF NOT EXISTS idx_polls_session_status ON polls (session_id, status);

-- 4. Poll Options
CREATE TABLE IF NOT EXISTS poll_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
  option_text VARCHAR(300) NOT NULL,
  display_order INTEGER NOT NULL,
  CONSTRAINT chk_poll_options_order CHECK (display_order >= 0),
  CONSTRAINT uq_poll_options_poll_order UNIQUE (poll_id, display_order)
);

CREATE INDEX IF NOT EXISTS idx_poll_options_poll_id ON poll_options (poll_id);

-- Deferred FK from polls.correct_option_id -> poll_options.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_polls_correct_option'
  ) THEN
    ALTER TABLE polls
      ADD CONSTRAINT fk_polls_correct_option
      FOREIGN KEY (correct_option_id)
      REFERENCES poll_options (id)
      ON DELETE SET NULL
      DEFERRABLE INITIALLY DEFERRED;
  END IF;
END $$;

-- 5. Poll Responses (1 response per Participant per Poll in initial release)
CREATE TABLE IF NOT EXISTS poll_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants (id) ON DELETE CASCADE,
  option_id UUID NOT NULL REFERENCES poll_options (id) ON DELETE CASCADE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_poll_responses_poll_participant UNIQUE (poll_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_poll_responses_poll_option ON poll_responses (poll_id, option_id);

-- 6. Q&A Questions
CREATE TABLE IF NOT EXISTS qa_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  participant_id UUID REFERENCES participants (id) ON DELETE SET NULL,
  question_text TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(20) NOT NULL DEFAULT 'published',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  answer_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  answered_at TIMESTAMPTZ,
  CONSTRAINT chk_qa_questions_status CHECK (status IN ('pending', 'published', 'answered', 'deleted'))
);

CREATE INDEX IF NOT EXISTS idx_qa_questions_session_status ON qa_questions (session_id, status);

-- 7. Q&A Votes (1 vote per Participant per question)
CREATE TABLE IF NOT EXISTS qa_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES qa_questions (id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_qa_votes_question_participant UNIQUE (question_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_qa_votes_question_id ON qa_votes (question_id);
