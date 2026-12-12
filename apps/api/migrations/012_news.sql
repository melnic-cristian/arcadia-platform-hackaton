CREATE TABLE IF NOT EXISTS news_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid REFERENCES artists(id) ON DELETE CASCADE,
  source varchar(120) NOT NULL,
  source_type varchar(12) NOT NULL,
  author varchar(120),
  url text,
  headline varchar(240) NOT NULL,
  body text NOT NULL DEFAULT '',
  reach int,
  shares int,
  mentions int,
  published_at timestamptz NOT NULL,
  timeline jsonb NOT NULL DEFAULT '[]',
  featured boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS news_items_published_idx ON news_items (published_at DESC);
CREATE INDEX IF NOT EXISTS news_items_artist_idx ON news_items (artist_id);

CREATE TABLE IF NOT EXISTS news_analysis (
  news_id uuid PRIMARY KEY REFERENCES news_items(id) ON DELETE CASCADE,
  category varchar(12) NOT NULL,
  sentiment numeric(3,2) NOT NULL DEFAULT 0,
  risk varchar(8) NOT NULL DEFAULT 'low',
  summary text NOT NULL DEFAULT '',
  promo_flag boolean NOT NULL DEFAULT false,
  overview jsonb NOT NULL DEFAULT '[]',
  likely_impact text,
  model varchar(60),
  analysed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS news_watches (
  news_id uuid NOT NULL REFERENCES news_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (news_id, user_id)
);
