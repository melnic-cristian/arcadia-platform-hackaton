CREATE TABLE IF NOT EXISTS domain_events (
  id bigserial PRIMARY KEY,
  type varchar(48) NOT NULL,
  roles text[] NOT NULL DEFAULT '{}',
  user_ids uuid[] NOT NULL DEFAULT '{}',
  artist_ids uuid[] NOT NULL DEFAULT '{}',
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS domain_events_user_ids_idx ON domain_events USING gin (user_ids);
