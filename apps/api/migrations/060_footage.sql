-- Footage finder (DATA-MODEL §6). Faces are stored only for fans who opted in; a match row exists only for such a fan.
CREATE TABLE IF NOT EXISTS face_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  model varchar(16) NOT NULL,
  embedding real[] NOT NULL,
  quality jsonb NOT NULL DEFAULT '{}',
  source_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS face_references_user_idx ON face_references (user_id);

CREATE TABLE IF NOT EXISTS event_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  past_show_id uuid REFERENCES past_shows(id) ON DELETE CASCADE,
  kind varchar(8) NOT NULL,
  title text,
  storage_key text,
  thumb_key text,
  duration_s integer,
  aspect varchar(8),
  resolution varchar(16),
  camera varchar(40),
  ai_pick boolean NOT NULL DEFAULT false,
  ai_rank integer,
  ready_to_post boolean NOT NULL DEFAULT false,
  scan_status varchar(12) NOT NULL DEFAULT 'none',
  scanned_at timestamptz,
  captured_at timestamptz,
  uploaded_at timestamptz,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((event_id IS NULL) <> (past_show_id IS NULL))
);
CREATE INDEX IF NOT EXISTS event_media_event_idx ON event_media (event_id);
CREATE INDEX IF NOT EXISTS event_media_show_idx ON event_media (past_show_id);

CREATE TABLE IF NOT EXISTS footage_matches (
  media_id uuid NOT NULL REFERENCES event_media(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score real NOT NULL,
  t_start numeric NOT NULL DEFAULT 0,
  t_end numeric NOT NULL DEFAULT 0,
  box jsonb,
  thumb_key text,
  clip_key text,
  hidden boolean NOT NULL DEFAULT false,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (media_id, user_id, t_start)
);
CREATE INDEX IF NOT EXISTS footage_matches_user_idx ON footage_matches (user_id);
