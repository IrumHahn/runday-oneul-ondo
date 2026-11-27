ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS chat_session text UNIQUE;
