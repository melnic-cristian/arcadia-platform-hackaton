// Smoke test: health, login per role, /auth/me, /sync, one GET per domain.
// Usage: node --env-file=apps/api/.env scripts/smoke/smoke.mjs --base http://localhost:3001
// Credentials come from the environment. Tokens and passwords are never printed.
const args = process.argv.slice(2);
const base = (args[args.indexOf('--base') + 1] ?? 'http://localhost:3001').replace(/\/$/, '') + '/api';
let failed = 0;

function line(ok, name, detail = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
}

async function call(method, path, { token, body } = {}) {
  try {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, json };
  } catch (e) {
    return { status: 0, json: null, error: e.message };
  }
}

const ACCOUNTS = [
  { role: 'manager', app: 'management', email: 'MANAGER_EMAIL', password: 'MANAGER_PASSWORD' },
  { role: 'scout', app: 'scout', email: 'SCOUT_EMAIL', password: 'SCOUT_PASSWORD' },
  { role: 'artist', app: 'artist', email: 'ARTIST_DEMO_EMAIL', password: 'ARTIST_DEMO_PASSWORD' },
  { role: 'fan', app: 'fan', email: 'FAN_DEMO_EMAIL', password: 'FAN_DEMO_PASSWORD' },
];

// One GET per domain; a 404 means the module is not built yet and is reported as SKIP.
const DOMAIN_GETS = {
  manager: ['/management/filters', '/management/overview/sales', '/management/events', '/management/roster', '/management/campaigns', '/management/news', '/management/fans'],
  scout: ['/scout/discover', '/scout/pipeline', '/scout/watchlist', '/scout/signed'],
  artist: ['/artist/me', '/artist/home', '/artist/calendar', '/artist/footage'],
  fan: ['/fan/home', '/fan/events', '/fan/inbox', '/fan/tickets', '/fan/footage'],
};

const health = await call('GET', '/health');
line(health.status === 200 && health.json?.status === 'ok', 'health', `HTTP ${health.status}`);

const tokens = {};
for (const a of ACCOUNTS) {
  const email = process.env[a.email];
  const password = process.env[a.password];
  if (!email || !password) { line(false, `login ${a.role}`, `${a.email} / ${a.password} not set`); continue; }
  const r = await call('POST', '/auth/login', { body: { email, password, app: a.app } });
  const ok = r.status === 200 && typeof r.json?.token === 'string' && r.json.user?.role === a.role;
  line(ok, `login ${a.role} → ${a.app}`, `HTTP ${r.status}`);
  if (!ok) continue;
  tokens[a.role] = r.json.token;
  const me = await call('GET', '/auth/me', { token: r.json.token });
  line(me.status === 200 && me.json?.role === a.role, `me ${a.role}`, `HTTP ${me.status}`);
  const sync = await call('GET', '/sync?since=0', { token: r.json.token });
  line(sync.status === 200 && Number.isInteger(sync.json?.cursor), `sync ${a.role}`, `HTTP ${sync.status} cursor ${sync.json?.cursor}`);
}

// A fan must be refused by the scout app.
if (process.env.FAN_DEMO_EMAIL && process.env.FAN_DEMO_PASSWORD) {
  const r = await call('POST', '/auth/login', { body: { email: process.env.FAN_DEMO_EMAIL, password: process.env.FAN_DEMO_PASSWORD, app: 'scout' } });
  line(r.status === 403, 'fan refused by scout app', `HTTP ${r.status}`);
}
const anon = await call('GET', '/auth/me');
line(anon.status === 401, 'no token → 401', `HTTP ${anon.status}`);

for (const [role, paths] of Object.entries(DOMAIN_GETS)) {
  if (!tokens[role]) continue;
  for (const p of paths) {
    const r = await call('GET', p, { token: tokens[role] });
    if (r.status === 404 && r.json?.message?.startsWith('Cannot GET')) { console.log(`SKIP  GET ${p}  not built yet`); continue; }
    line(r.status === 200, `GET ${p}`, `HTTP ${r.status}${r.status !== 200 && r.json?.message ? ' ' + r.json.message : ''}`);
  }
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
