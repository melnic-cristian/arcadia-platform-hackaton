CREATE TABLE IF NOT EXISTS artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL UNIQUE,
  slug varchar(120) NOT NULL UNIQUE,
  genre varchar(80),
  monthly_listeners int,
  status varchar(16) NOT NULL DEFAULT 'roster',
  signed_at timestamptz,
  deal varchar(120),
  manager_name varchar(80) DEFAULT 'Andrei P.',
  home_city varchar(80),
  bio varchar(240),
  photo_key text,
  fan_page_enabled boolean NOT NULL DEFAULT true,
  source_prospect_id uuid,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
