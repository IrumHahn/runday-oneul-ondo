CREATE FUNCTION total_option_stock(options jsonb) RETURNS bigint
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT COALESCE(sum((entry->>'stock')::integer), 0)
  FROM jsonb_array_elements(options) AS entry
$$;

CREATE TABLE products (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  price integer NOT NULL CHECK (price > 0),
  sale_price integer CHECK (sale_price > 0 AND sale_price <= price),
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) > 0),
  stock bigint GENERATED ALWAYS AS (total_option_stock(options)) STORED,
  cover jsonb NOT NULL,
  wearing jsonb NOT NULL,
  mood jsonb NOT NULL,
  highlights jsonb NOT NULL DEFAULT '[]',
  features jsonb NOT NULL DEFAULT '[]',
  featured boolean NOT NULL DEFAULT false,
  visible boolean NOT NULL DEFAULT false,
  source_url text NOT NULL DEFAULT '',
  deleted_at timestamptz
);

CREATE TABLE orders (
  number text PRIMARY KEY,
  request_id uuid NOT NULL UNIQUE,
  items jsonb NOT NULL CHECK (jsonb_array_length(items) > 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  amount bigint NOT NULL CHECK (amount > 0),
  customer_name text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'cancelled', 'refunded')),
  shipping_status text NOT NULL DEFAULT 'pending' CHECK (shipping_status IN ('pending', 'preparing', 'shipped', 'delivered', 'cancelled')),
  carrier text NOT NULL DEFAULT '',
  tracking_number text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX orders_created_at_idx ON orders (created_at DESC);
CREATE INDEX orders_paid_at_idx ON orders (paid_at) WHERE payment_status = 'paid';

CREATE TABLE inquiries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_name text NOT NULL,
  phone text NOT NULL,
  message text NOT NULL,
  source text NOT NULL CHECK (source IN ('chatbot', 'form')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered')),
  reply text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE posts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
