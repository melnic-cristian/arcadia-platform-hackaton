CREATE TABLE IF NOT EXISTS tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  isrc varchar(16),
  released_on date NOT NULL,
  duration_s int NOT NULL DEFAULT 200
);
CREATE INDEX IF NOT EXISTS tracks_artist_idx ON tracks (artist_id);

CREATE TABLE IF NOT EXISTS releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  kind varchar(8) NOT NULL DEFAULT 'single',
  released_on date NOT NULL,
  lead_track_id uuid NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  previous_release_id uuid REFERENCES releases(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  track_id uuid REFERENCES tracks(id) ON DELETE CASCADE,
  title varchar(200) NOT NULL,
  kind varchar(8) NOT NULL DEFAULT 'video',
  published_at timestamptz NOT NULL,
  duration_s int NOT NULL DEFAULT 200
);

CREATE TABLE IF NOT EXISTS analytics_channel_daily (
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  channel varchar(16) NOT NULL,
  date date NOT NULL,
  plays int NOT NULL DEFAULT 0,
  listeners int NOT NULL DEFAULT 0,
  PRIMARY KEY (artist_id, channel, date)
);
CREATE TABLE IF NOT EXISTS analytics_track_daily (
  track_id uuid NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  channel varchar(16) NOT NULL,
  date date NOT NULL,
  plays int NOT NULL DEFAULT 0,
  listeners int NOT NULL DEFAULT 0,
  saves int NOT NULL DEFAULT 0,
  shazams int NOT NULL DEFAULT 0,
  purchases int NOT NULL DEFAULT 0,
  PRIMARY KEY (track_id, channel, date)
);
CREATE TABLE IF NOT EXISTS analytics_video_daily (
  video_id uuid NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  date date NOT NULL,
  views int NOT NULL DEFAULT 0,
  watch_minutes int NOT NULL DEFAULT 0,
  subscribers_gained int NOT NULL DEFAULT 0,
  PRIMARY KEY (video_id, date)
);
CREATE TABLE IF NOT EXISTS analytics_track_meta (
  track_id uuid NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  channel varchar(16) NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]',
  playlists jsonb NOT NULL DEFAULT '[]',
  cities jsonb NOT NULL DEFAULT '[]',
  retention jsonb NOT NULL DEFAULT '[]',
  traffic jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY (track_id, channel)
);
-- Streaming listener cities: the only city data in the system.
CREATE TABLE IF NOT EXISTS analytics_artist_cities (
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  channel varchar(16) NOT NULL,
  city varchar(80) NOT NULL,
  country char(2) NOT NULL DEFAULT 'RO',
  share_pct numeric(5,2) NOT NULL,
  listeners int NOT NULL,
  rank int NOT NULL,
  PRIMARY KEY (artist_id, channel, city)
);
