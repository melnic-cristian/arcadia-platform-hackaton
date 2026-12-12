CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  title varchar(120),
  venue varchar(120) NOT NULL,
  city varchar(80) NOT NULL,
  starts_at timestamptz NOT NULL,
  doors varchar(5) NOT NULL DEFAULT '20:00',
  about text NOT NULL DEFAULT '',
  price_lei int NOT NULL DEFAULT 0,
  fee_lei int NOT NULL DEFAULT 0,
  capacity int NOT NULL,
  ticket_types jsonb NOT NULL DEFAULT '[]',
  usual_pace_curve jsonb NOT NULL DEFAULT '[]',
  sales_open_at timestamptz NOT NULL DEFAULT now(),
  sale_status varchar(12) NOT NULL DEFAULT 'on_sale',
  presale boolean NOT NULL DEFAULT false,
  grant_on_signup boolean NOT NULL DEFAULT false,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS events_artist_idx ON events (artist_id);
CREATE INDEX IF NOT EXISTS events_starts_idx ON events (starts_at);

CREATE TABLE IF NOT EXISTS addons (
  id varchar(40) PRIMARY KEY,
  title varchar(120) NOT NULL,
  detail varchar(200) NOT NULL DEFAULT '',
  price_lei int NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0
);
