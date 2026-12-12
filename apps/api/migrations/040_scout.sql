-- Talent scout. Real numbers, fictional identities: real ids and URLs live only in scout_provider_refs.

CREATE TABLE IF NOT EXISTS scout_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pseudonym varchar(80) NOT NULL UNIQUE,
  initials varchar(4) NOT NULL,
  kind varchar(8) NOT NULL DEFAULT 'unknown',
  genre varchar(60),
  city varchar(80),
  country char(2) NOT NULL DEFAULT 'RO',
  region_tag varchar(10) NOT NULL DEFAULT 'RO',
  first_release_on date,
  label_status varchar(16) NOT NULL DEFAULT 'unknown',
  distributor varchar(40),
  label_evidence jsonb NOT NULL DEFAULT '[]',
  headline varchar(160),
  headline_ai boolean NOT NULL DEFAULT false,
  score int,
  score_breakdown jsonb,
  score_at_signing int,
  stage varchar(12),
  stage_since timestamptz,
  owner_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  added_via varchar(8) NOT NULL DEFAULT 'pool',
  is_demo boolean NOT NULL DEFAULT false,
  is_seed boolean NOT NULL DEFAULT false,
  signed_artist_id uuid REFERENCES artists(id) ON DELETE SET NULL,
  signed_at timestamptz,
  deal varchar(120),
  tracked_since timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scout_prospects_score_idx ON scout_prospects (score DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS scout_prospects_stage_idx ON scout_prospects (stage);

-- PRIVATE. Read only by the provider job (src/scout/providers). Never joined into a response.
CREATE TABLE IF NOT EXISTS scout_provider_refs (
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  provider varchar(16) NOT NULL,
  external_id varchar(200) NOT NULL,
  url text,
  PRIMARY KEY (provider, external_id)
);
CREATE INDEX IF NOT EXISTS scout_provider_refs_prospect_idx ON scout_provider_refs (prospect_id);

CREATE TABLE IF NOT EXISTS scout_metric_snapshots (
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  metric varchar(32) NOT NULL,
  captured_on date NOT NULL,
  value numeric NOT NULL,
  provider varchar(16) NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (prospect_id, metric, captured_on)
);
CREATE INDEX IF NOT EXISTS scout_metric_snapshots_metric_idx ON scout_metric_snapshots (metric, captured_on);

CREATE TABLE IF NOT EXISTS scout_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  title varchar(120) NOT NULL,
  kind varchar(8) NOT NULL DEFAULT 'single',
  tracks int NOT NULL DEFAULT 1,
  released_on date NOT NULL,
  plays int,
  plays_growth_pct numeric,
  provider varchar(16) NOT NULL DEFAULT 'demo',
  is_demo boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS scout_releases_prospect_idx ON scout_releases (prospect_id, released_on DESC);

CREATE TABLE IF NOT EXISTS scout_watchlist (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, prospect_id)
);

CREATE TABLE IF NOT EXISTS scout_spikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  metric varchar(32) NOT NULL,
  delta numeric NOT NULL,
  multiple numeric NOT NULL,
  window_hours int NOT NULL DEFAULT 24,
  facts jsonb NOT NULL DEFAULT '{}',
  detected_at timestamptz NOT NULL DEFAULT now(),
  logged_at timestamptz,
  logged_by uuid REFERENCES users(id) ON DELETE SET NULL,
  is_seed boolean NOT NULL DEFAULT false,
  UNIQUE (prospect_id, metric, detected_at)
);

CREATE TABLE IF NOT EXISTS scout_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  kind varchar(12) NOT NULL,
  method varchar(32),
  note text,
  meta jsonb NOT NULL DEFAULT '{}',
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scout_log_prospect_idx ON scout_log (prospect_id, at DESC);

CREATE TABLE IF NOT EXISTS scout_contact_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES scout_prospects(id) ON DELETE CASCADE,
  kind varchar(32) NOT NULL,
  display varchar(120) NOT NULL,
  source varchar(120) NOT NULL,
  confidence varchar(8) NOT NULL DEFAULT 'medium',
  sort_order int NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS scout_contact_methods_prospect_idx ON scout_contact_methods (prospect_id);

CREATE TABLE IF NOT EXISTS scout_provider_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider varchar(16) NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status varchar(8) NOT NULL DEFAULT 'running',
  prospects int NOT NULL DEFAULT 0,
  metrics int NOT NULL DEFAULT 0,
  error text
);

-- The score (SCOUT-DATA §5). The weights live only here. Signed prospects keep the score they had at signing.
-- likes_per_view is stored as a percentage (6.8 = 6.8%).
CREATE OR REPLACE FUNCTION scout_refresh_scores(as_of date) RETURNS void LANGUAGE sql AS $$
  WITH m AS (
    SELECT s.prospect_id, s.metric,
           (array_agg(s.value ORDER BY s.captured_on DESC))[1] AS v0,
           (array_agg(s.value ORDER BY s.captured_on DESC) FILTER (WHERE s.captured_on <= as_of - 30))[1] AS v30,
           (array_agg(s.value ORDER BY s.captured_on) FILTER (WHERE s.captured_on >= as_of - 90))[1] AS v90,
           as_of - min(s.captured_on) AS days
    FROM scout_metric_snapshots s
    WHERE s.captured_on <= as_of AND s.captured_on >= as_of - 120
    GROUP BY 1, 2
  ), g AS (
    -- Less than 28 days of history: no growth (no fake growth from a 2-day-old series).
    SELECT prospect_id, metric, v0,
           CASE WHEN days >= 28 AND v30 > 0 THEN v0 / v30 - 1 END AS g30,
           CASE WHEN days >= 28 AND v90 > 0 THEN v0 / v90 - 1 END AS g90,
           CASE WHEN metric LIKE 'spotify%' THEN 'spotify' WHEN metric LIKE 'youtube%' THEN 'youtube' WHEN metric LIKE 'tiktok%' THEN 'tiktok'
                WHEN metric LIKE 'instagram%' THEN 'instagram' WHEN metric LIKE 'deezer%' THEN 'deezer' WHEN metric LIKE 'lastfm%' THEN 'lastfm' END AS platform
    FROM m
  ), best AS (
    SELECT DISTINCT ON (prospect_id) prospect_id, metric, g30, g90
    FROM g
    WHERE metric IN ('spotify_followers', 'youtube_subscribers', 'deezer_fans', 'lastfm_listeners', 'instagram_followers') AND g30 IS NOT NULL
    ORDER BY prospect_id, g30 DESC
  ), plat AS (
    SELECT prospect_id, count(*) AS tracked, count(*) FILTER (WHERE grows) AS growing,
           coalesce(array_agg(platform ORDER BY platform) FILTER (WHERE grows), '{}') AS platforms
    FROM (SELECT prospect_id, platform, bool_or(g30 > 0.10) AS grows FROM g WHERE platform IS NOT NULL AND g30 IS NOT NULL GROUP BY 1, 2) x
    GROUP BY 1
  ), eng AS (
    SELECT prospect_id, v0 FROM g WHERE metric = 'likes_per_view'
  ), rel AS (
    SELECT prospect_id, count(*) AS n FROM scout_releases WHERE released_on > as_of - 183 AND released_on <= as_of GROUP BY 1
  ), roster AS (
    SELECT DISTINCT lower(genre) AS genre FROM artists WHERE status = 'roster' AND genre IS NOT NULL
  ), tok AS (
    SELECT DISTINCT t FROM roster, regexp_split_to_table(roster.genre, '[^a-z]+') t WHERE length(t) >= 3
  ), parts AS (
    SELECT p.id,
           least(1, greatest(0, coalesce(b.g30, 0) / 0.80)) AS growth,
           CASE WHEN coalesce(b.g30, 0) > 0 AND coalesce(b.g90, 0) > 0
                THEN least(1, greatest(0, (ln(1 + b.g30) / ln(1 + b.g90) - 0.33) / 0.5)) ELSE 0 END AS acceleration,
           CASE WHEN coalesce(pl.tracked, 0) > 0 THEN pl.growing::numeric / pl.tracked ELSE 0 END AS cross_platform,
           least(1, greatest(0, coalesce(e.v0, 0) / 9.0)) AS engagement,
           least(1, coalesce(r.n, 0) / 4.0) AS cadence,
           CASE WHEN p.genre IS NULL THEN 0.6
                WHEN EXISTS (SELECT 1 FROM roster WHERE roster.genre = lower(p.genre)) THEN 0.3
                WHEN EXISTS (SELECT 1 FROM tok WHERE position(tok.t IN lower(p.genre)) > 0) THEN 0.6
                ELSE 1 END AS roster_fit,
           b.metric AS growth_metric, b.g30, b.g90, coalesce(pl.tracked, 0) AS tracked, coalesce(pl.growing, 0) AS growing,
           coalesce(pl.platforms, '{}') AS platforms, coalesce(r.n, 0) AS releases, e.v0 AS likes_per_view
    FROM scout_prospects p
    LEFT JOIN best b ON b.prospect_id = p.id
    LEFT JOIN plat pl ON pl.prospect_id = p.id
    LEFT JOIN eng e ON e.prospect_id = p.id
    LEFT JOIN rel r ON r.prospect_id = p.id
    WHERE p.stage IS DISTINCT FROM 'signed'
  )
  UPDATE scout_prospects p
  SET score = round(100 * (0.30 * x.growth + 0.20 * x.acceleration + 0.15 * x.cross_platform + 0.15 * x.engagement + 0.10 * x.cadence + 0.10 * x.roster_fit)),
      score_breakdown = jsonb_build_object(
        'growth', round(x.growth::numeric, 3), 'acceleration', round(x.acceleration::numeric, 3), 'crossPlatform', round(x.cross_platform::numeric, 3),
        'engagement', round(x.engagement::numeric, 3), 'cadence', round(x.cadence::numeric, 3), 'rosterFit', x.roster_fit,
        'growthMetric', x.growth_metric, 'growth30Pct', round((x.g30 * 100)::numeric, 1), 'growth90Pct', round((x.g90 * 100)::numeric, 1),
        'platformsTracked', x.tracked, 'platformsGrowing', x.growing, 'growingPlatforms', to_jsonb(x.platforms),
        'releases6m', x.releases, 'likesPerViewPct', x.likes_per_view),
      updated_at = now()
  FROM parts x
  WHERE x.id = p.id;
$$;
