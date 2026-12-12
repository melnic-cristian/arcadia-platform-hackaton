-- Every ticket sale, Fan app or external. campaign_id / offer_id point at management tables (010+).
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  channel varchar(12) NOT NULL DEFAULT 'fan_app',
  external_seller varchar(40),
  buyer_email varchar(255),
  ticket_type varchar(40) NOT NULL,
  qty int NOT NULL,
  unit_price_lei int NOT NULL,
  total_lei int NOT NULL,
  campaign_id uuid,
  offer_id uuid,
  is_seed boolean NOT NULL DEFAULT false,
  -- true for orders written ahead of time by the campaign simulation (visible once created_at has passed in sim time)
  simulated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_event_created_idx ON orders (event_id, created_at);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id);
CREATE INDEX IF NOT EXISTS orders_buyer_email_idx ON orders (lower(buyer_email));
CREATE INDEX IF NOT EXISTS orders_campaign_idx ON orders (campaign_id);

CREATE TABLE IF NOT EXISTS order_addons (
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  addon_id varchar(40) NOT NULL REFERENCES addons(id),
  price_lei int NOT NULL,
  PRIMARY KEY (order_id, addon_id)
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE,
  ticket_type varchar(40) NOT NULL,
  label varchar(80) NOT NULL DEFAULT 'General admission',
  status varchar(12) NOT NULL DEFAULT 'valid',
  seat_index int NOT NULL DEFAULT 1,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_user_idx ON tickets (user_id);
CREATE INDEX IF NOT EXISTS tickets_event_idx ON tickets (event_id);
CREATE INDEX IF NOT EXISTS tickets_order_idx ON tickets (order_id);

CREATE TABLE IF NOT EXISTS follows (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, artist_id)
);
CREATE INDEX IF NOT EXISTS follows_artist_idx ON follows (artist_id);
