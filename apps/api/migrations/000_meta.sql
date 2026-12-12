CREATE TABLE IF NOT EXISTS seed_meta (
  name text PRIMARY KEY,
  version text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Deterministic "random" numbers for seeds: 0 .. 2^32-1 from any text.
CREATE OR REPLACE FUNCTION h32(t text) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT ('x' || substr(md5(t), 1, 8))::bit(32)::bigint $$;

CREATE OR REPLACE FUNCTION tier_of(points int) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT CASE WHEN points >= 500 THEN 'Gold' WHEN points >= 200 THEN 'Silver' ELSE 'Fan' END $$;
