-- Simulated campaign orders are written ahead of time and become visible as demo time passes.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS visible_at timestamptz;
CREATE OR REPLACE VIEW sales_orders AS
  SELECT * FROM orders WHERE visible_at IS NULL OR visible_at <= now();

CREATE TABLE IF NOT EXISTS action_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  type varchar(8) NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  triggers jsonb NOT NULL DEFAULT '[]',
  audience jsonb NOT NULL DEFAULT '{}',
  offer jsonb,
  message jsonb NOT NULL DEFAULT '{}',
  guardrails jsonb NOT NULL DEFAULT '{}',
  is_seed boolean NOT NULL DEFAULT false,
  seed_snapshot jsonb,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz
);

CREATE TABLE IF NOT EXISTS campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid REFERENCES action_templates(id) ON DELETE SET NULL,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  artist_id uuid REFERENCES artists(id) ON DELETE CASCADE,
  type varchar(8) NOT NULL,
  status varchar(8) NOT NULL DEFAULT 'draft',
  name varchar(160) NOT NULL,
  audience_rules jsonb NOT NULL DEFAULT '{}',
  audience_count int,
  offer jsonb,
  title varchar(160) NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  channels jsonb NOT NULL DEFAULT '["inbox"]',
  drafted_by_ai boolean NOT NULL DEFAULT false,
  copy_ai boolean NOT NULL DEFAULT false,
  alert_key varchar(80),
  is_test boolean NOT NULL DEFAULT false,
  is_seed boolean NOT NULL DEFAULT false,
  -- seeded past campaigns: { openRatePct, conversionByTier: { Gold, Silver, Fan }, label }
  benchmark jsonb,
  forecast jsonb,
  was jsonb,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  sim_started_at timestamptz
);
CREATE INDEX IF NOT EXISTS campaigns_event_idx ON campaigns (event_id);
CREATE INDEX IF NOT EXISTS campaigns_artist_idx ON campaigns (artist_id);

CREATE TABLE IF NOT EXISTS campaign_events (
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type varchar(12) NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  visible_at timestamptz,
  PRIMARY KEY (campaign_id, user_id, type)
);

CREATE TABLE IF NOT EXISTS offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES campaigns(id) ON DELETE CASCADE,
  template_id uuid REFERENCES action_templates(id) ON DELETE SET NULL,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  kind varchar(16) NOT NULL,
  title varchar(160) NOT NULL,
  detail text NOT NULL DEFAULT '',
  ticket_type varchar(40),
  window_start timestamptz NOT NULL DEFAULT now(),
  window_end timestamptz NOT NULL,
  discount_pct int,
  per_fan_limit int NOT NULL DEFAULT 2,
  total_cap int,
  redeemed int NOT NULL DEFAULT 0,
  loyalty_bonus int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS offers_campaign_idx ON offers (campaign_id);
CREATE INDEX IF NOT EXISTS offers_event_idx ON offers (event_id);

CREATE TABLE IF NOT EXISTS offer_recipients (
  offer_id uuid NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  redeemed_at timestamptz,
  redeemed_qty int NOT NULL DEFAULT 0,
  PRIMARY KEY (offer_id, user_id)
);
CREATE INDEX IF NOT EXISTS offer_recipients_user_idx ON offer_recipients (user_id);

CREATE TABLE IF NOT EXISTS fan_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(12) NOT NULL,
  title varchar(200) NOT NULL,
  body text NOT NULL DEFAULT '',
  artist_id uuid,
  event_id uuid,
  offer_id uuid,
  campaign_id uuid,
  media_id uuid,
  read_at timestamptz,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fan_notifications_user_idx ON fan_notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS fan_notifications_campaign_idx ON fan_notifications (campaign_id);
