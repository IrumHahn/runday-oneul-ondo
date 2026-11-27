ALTER TABLE products
  ADD COLUMN shop_detail jsonb,
  ADD COLUMN import_source text NOT NULL DEFAULT '',
  ADD COLUMN imported_at timestamptz,
  ADD COLUMN review_pending boolean NOT NULL DEFAULT false,
  ADD COLUMN source_original jsonb,
  ADD COLUMN source_sold_out boolean NOT NULL DEFAULT false;

CREATE INDEX products_active_source_url_idx ON products (source_url)
  WHERE source_url <> '' AND deleted_at IS NULL;
