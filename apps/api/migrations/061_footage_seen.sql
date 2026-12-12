-- "7 new" on the Moments screen: a match is new until the fan opens that show's moments.
ALTER TABLE footage_matches ADD COLUMN IF NOT EXISTS seen_at timestamptz;
