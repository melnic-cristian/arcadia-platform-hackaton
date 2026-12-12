-- Artist app: where the artist is in the four-step invite flow, and the profile as seeded (for demo reset).
ALTER TABLE artists ADD COLUMN IF NOT EXISTS app_step text;
ALTER TABLE artists ADD COLUMN IF NOT EXISTS seed_profile jsonb;
CREATE INDEX IF NOT EXISTS artist_invites_code_idx ON artist_invites (code);
