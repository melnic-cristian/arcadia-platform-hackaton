import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().default(3001),
  JWT_SECRET: z.string().min(16),
  CORS_ORIGINS: z.string().default('*'),
  DEMO_NOW: z.string().default('2026-12-12T08:00:00Z'),
  DEMO_RESULTS_SPEED: z.coerce.number().positive().default(3600),
  ANTHROPIC_API_KEY: z.string().optional(),
  DISCO_MODEL: z.string().default('claude-sonnet-5-5'),
  MANAGER_EMAIL: z.string().optional(),
  MANAGER_PASSWORD: z.string().optional(),
  SCOUT_EMAIL: z.string().optional(),
  SCOUT_PASSWORD: z.string().optional(),
  ARTIST_DEMO_EMAIL: z.string().optional(),
  ARTIST_DEMO_PASSWORD: z.string().optional(),
  FAN_DEMO_EMAIL: z.string().optional(),
  FAN_DEMO_PASSWORD: z.string().optional(),
  TEAM_FAN_EMAILS: z.string().optional(),
  /** Fan app Google / Apple buttons sign into the demo fan (no provider flow). `off` turns them off. */
  DEMO_SOCIAL_LOGIN: z.enum(['on', 'off']).default('on'),
  /** `on` shows the test account under the internal apps' sign-in forms (for the jury). Off unless set. */
  DEMO_CREDENTIALS: z.enum(['on', 'off']).default('off'),
  ARTIST_APP_URL: z.string().default('http://localhost:5176'),
  SCOUT_APP_URL: z.string().default('http://localhost:5175'),
  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  /** `path` for stores that answer CORS only on path-style addresses (the Railway bucket); the same switch as on the face service. */
  S3_ADDRESSING: z.enum(['virtual', 'path']).default('virtual'),
  FACE_SERVICE_URL: z.string().optional(),
  FACE_INTERNAL_KEY: z.string().optional(),
  SCOUT_PSEUDONYM_SECRET: z.string().optional(),
  SCOUT_MARKETS: z.string().default('RO,MD'),
  YOUTUBE_API_KEY: z.string().optional(),
  LASTFM_API_KEY: z.string().optional(),
  MUSICBRAINZ_USER_AGENT: z.string().optional(),
  SCOUT_CRON_ENABLED: z.string().default('true'),
  /** Daily provider run times, Europe/Bucharest, comma separated. */
  SCOUT_CRON_TIMES: z.string().default('06:00'),
});
export type Config = z.infer<typeof Env>;

let cached: Config | null = null;

/** Reads and validates the environment once. Error messages name variables, never values. */
export function config(): Config {
  if (cached) return cached;
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) env[k] = v === '' ? undefined : v;
  const parsed = Env.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid or missing environment variables: ${names}`);
  }
  cached = parsed.data;
  return cached;
}
