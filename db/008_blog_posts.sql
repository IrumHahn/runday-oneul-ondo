ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS faq jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(faq) = 'array'),
  ADD COLUMN IF NOT EXISTS product_slug text REFERENCES products(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS posts_published_idx ON posts (published_at DESC, id DESC)
  WHERE published_at IS NOT NULL;
