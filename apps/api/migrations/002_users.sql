CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL UNIQUE,
  password varchar(100) NOT NULL,
  first_name varchar(60),
  last_name varchar(60),
  display_name varchar(120),
  city varchar(60) NOT NULL DEFAULT 'București',
  role varchar(16) NOT NULL DEFAULT 'fan',
  artist_id uuid REFERENCES artists(id) ON DELETE SET NULL,
  loyalty_points int NOT NULL DEFAULT 340,
  push_opt_in boolean NOT NULL DEFAULT true,
  pseudonym varchar(24),
  face_photo_key text,
  footage_opt_in boolean NOT NULL DEFAULT false,
  footage_opt_in_at timestamptz,
  is_seed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
CREATE INDEX IF NOT EXISTS users_artist_idx ON users (artist_id);
