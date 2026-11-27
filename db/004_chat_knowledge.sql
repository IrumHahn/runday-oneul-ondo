CREATE TABLE knowledge (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 500),
  question_key text NOT NULL UNIQUE CHECK (question_key <> ''),
  answer text NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 4000),
  source text NOT NULL CHECK (source IN ('direct', 'inquiry')),
  inquiry_id bigint UNIQUE REFERENCES inquiries(id),
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source = 'inquiry') = (inquiry_id IS NOT NULL))
);

CREATE TABLE unanswered_chat_questions (
  question_key text PRIMARY KEY,
  question text NOT NULL,
  occurrences bigint NOT NULL DEFAULT 1,
  last_asked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX unanswered_chat_questions_recent_idx ON unanswered_chat_questions (last_asked_at DESC);
