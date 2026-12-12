-- Artist app. Platform connections are simulated in the demo.
CREATE TABLE IF NOT EXISTS artist_platform_connections (
  artist_id uuid NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  platform varchar(32) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'not_connected',
  handle varchar(80),
  connected_at timestamptz,
  PRIMARY KEY (artist_id, platform)
);
