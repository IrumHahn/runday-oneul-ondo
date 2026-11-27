ALTER TABLE knowledge ADD COLUMN aliases text[] NOT NULL DEFAULT '{}';
ALTER TABLE knowledge DROP CONSTRAINT knowledge_source_check;
ALTER TABLE knowledge ADD CHECK (source IN ('direct', 'inquiry', 'draft', 'unanswered'));
ALTER TABLE knowledge ADD CHECK (source <> 'draft' OR NOT enabled);

CREATE TABLE chat_test_questions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 500),
  expected text NOT NULL CHECK (char_length(expected) BETWEEN 1 AND 500),
  last_answer text,
  last_card text,
  tested_at timestamptz,
  correct boolean
);
