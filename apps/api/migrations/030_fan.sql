-- Fan app bookkeeping that lets demo reset put things back.

-- Every loyalty point given by the app (orders with an add-on, offer bonuses). Reset subtracts them.
CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points int NOT NULL,
  reason varchar(40) NOT NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS loyalty_ledger_user_idx ON loyalty_ledger (user_id);

-- Seeded follows a fan removed in the app. Reset puts them back.
CREATE TABLE IF NOT EXISTS follow_removals (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  followed_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, artist_id)
);

CREATE INDEX IF NOT EXISTS fan_notifications_user_idx ON fan_notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_event_user_idx ON tickets (event_id, user_id);
