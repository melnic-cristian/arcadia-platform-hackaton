CREATE TABLE IF NOT EXISTS artist_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  email varchar(255) NOT NULL,
  code varchar(32) NOT NULL UNIQUE,
  invited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  expires_at timestamptz
);
CREATE INDEX IF NOT EXISTS artist_invites_artist_idx ON artist_invites (artist_id);

CREATE TABLE IF NOT EXISTS artist_onboarding_steps (
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  step varchar(32) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending',
  detail jsonb NOT NULL DEFAULT '{}',
  done_at timestamptz,
  PRIMARY KEY (artist_id, step)
);
