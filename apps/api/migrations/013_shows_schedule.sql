CREATE TABLE IF NOT EXISTS past_shows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  city varchar(80) NOT NULL,
  venue varchar(120) NOT NULL,
  show_date date NOT NULL,
  capacity int NOT NULL
);
CREATE TABLE IF NOT EXISTS past_attendance (
  show_id uuid NOT NULL REFERENCES past_shows(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addons int NOT NULL DEFAULT 0,
  PRIMARY KEY (show_id, user_id)
);
CREATE INDEX IF NOT EXISTS past_attendance_user_idx ON past_attendance (user_id);

-- The label's booking calendar; the Artist app reads only this.
CREATE TABLE IF NOT EXISTS artist_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  kind varchar(12) NOT NULL DEFAULT 'show',
  status varchar(12) NOT NULL DEFAULT 'confirmed',
  title varchar(160) NOT NULL,
  venue varchar(120),
  city varchar(80),
  starts_at timestamptz NOT NULL,
  on_sale_at timestamptz,
  set_time varchar(24),
  day_plan jsonb NOT NULL DEFAULT '[]',
  contacts jsonb NOT NULL DEFAULT '[]',
  riders jsonb NOT NULL DEFAULT '[]',
  is_seed boolean NOT NULL DEFAULT false,
  seed_snapshot jsonb,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS artist_schedule_event_idx ON artist_schedule (event_id) WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS artist_schedule_artist_idx ON artist_schedule (artist_id, starts_at);

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS past_show_id uuid REFERENCES past_shows(id) ON DELETE SET NULL;
