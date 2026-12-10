-- Module 7: Add Q&A moderation configuration to sessions
-- Preserves all existing tables, constraints, and data.

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS qa_moderation_required BOOLEAN NOT NULL DEFAULT FALSE;
