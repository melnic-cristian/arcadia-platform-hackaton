// Cross-app flows (FLOWS 1, 2, 3, 5, 6, 7) against a running API, as the four demo accounts.
// Usage: node --env-file=apps/api/.env scripts/smoke/flows.mjs --base http://localhost:3001 [--jpeg <photo without a face>]
// It resets the demo before and after. Credentials come from the environment and are never printed.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const base = (arg('--base') ?? 'http://localhost:3001').replace(/\/$/, '') + '/api';
let failed = 0;
const line = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); return ok; };

async function call(method, path, { token, body } = {}) {
  try {
    const res = await fetch(base + path, {
      method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000),
    });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, json };
  } catch (e) {
    return { status: 0, json: null };
  }
}
async function login(role, app, emailVar, passwordVar) {
  const r = await call('POST', '/auth/login', { body: { email: process.env[emailVar], password: process.env[passwordVar], app } });
  if (r.status !== 200) { line(false, `login ${role}`, `HTTP ${r.status}`); process.exit(1); }
  return r.json.token;
}
const find = (v, test) => {
  if (!v || typeof v !== 'object') return null;
  if (!Array.isArray(v) && test(v)) return v;
  for (const x of Object.values(v)) { const hit = find(x, test); if (hit) return hit; }
  return null;
};
const cursor = async (token) => (await call('GET', '/sync?since=0', { token })).json.cursor;
const eventsSince = async (token, since) => (await call('GET', `/sync?since=${since}`, { token })).json;

const mgr = await login('manager', 'management', 'MANAGER_EMAIL', 'MANAGER_PASSWORD');
const sct = await login('scout', 'scout', 'SCOUT_EMAIL', 'SCOUT_PASSWORD');
const art = await login('artist', 'artist', 'ARTIST_DEMO_EMAIL', 'ARTIST_DEMO_PASSWORD');
const fan = await login('fan', 'fan', 'FAN_DEMO_EMAIL', 'FAN_DEMO_PASSWORD');
const reset = () => call('POST', '/management/demo/reset', { token: mgr });
line((await reset()).status < 300, 'demo reset (before)');

// ---- Flow 1: sign → onboard → artist joins
{
  const mgrAt = await cursor(mgr);
  const pipe = (await call('GET', '/scout/pipeline', { token: sct })).json;
  const lumen = find(pipe, (o) => o.pseudonym === 'Lumen Drift');
  const signed = await call('POST', `/scout/prospects/${lumen?.id}/sign`, { token: sct, body: { deal: 'EP deal · 2 years', signedOn: '2026-12-12', inviteEmail: `lumen-${randomBytes(3).toString('hex')}@example.com`, labelManager: 'Ana M.' } });
  line(signed.status === 200 && signed.json?.onboardingDone === 2, 'F1 scout marks Lumen Drift as signed', `HTTP ${signed.status}`);
  const s1 = (await call('GET', '/management/signings', { token: mgr })).json;
  line(/2 of 6/.test(s1?.items?.[0]?.banner ?? ''), 'F1 Management banner: 2 of 6 steps');
  line((await eventsSince(mgr, mgrAt)).events.some((e) => e.type === 'artist.signed'), 'F1 Management receives artist.signed');
  const code = signed.json?.inviteUrl?.split('/').pop();
  const pre = await call('GET', `/artist/invites/${code}`);
  line(pre.json?.status === 'valid' && pre.json?.artistName === 'Lumen Drift', 'F1 invite link opens', `status ${pre.json?.status}`);
  const acc = await call('POST', `/artist/invites/${code}/accept`, { body: { password: randomBytes(12).toString('hex') } });
  const lum = acc.json?.token;
  line(acc.status === 200 && acc.json?.user?.role === 'artist', 'F1 artist creates the account', `HTTP ${acc.status}`);
  await call('PATCH', '/artist/me', { token: lum, body: { bio: 'Indie electronic from Chișinău.' } });
  const con = await call('POST', '/artist/platforms/spotify_for_artists/connect', { token: lum });
  line(con.json?.platforms?.[0]?.status === 'connected', 'F1 artist connects Spotify for Artists');
  await call('POST', '/artist/onboarding/complete', { token: lum });
  const home = (await call('GET', '/artist/home', { token: lum })).json;
  line(home?.firstDay === true && Array.isArray(home?.checklist), 'F1 artist sees the first-day Home');
  const s2 = (await call('GET', '/management/signings', { token: mgr })).json;
  line(/4 of 6/.test(s2?.items?.[0]?.banner ?? ''), 'F1 Management banner: 4 of 6 steps');
  const sg = (await call('GET', '/scout/signed', { token: sct })).json;
  line(sg?.[0]?.invite?.status === 'accepted' && sg?.[0]?.streamingData === 'connected', 'F1 Scout Signed page: invite accepted, data connected');

  // ---- Flow 3: show booked → calendars
  const artistId = acc.json?.user?.artistId;
  const lumAt = await cursor(lum);
  const ev = await call('POST', '/management/events', { token: mgr, body: { artistId, title: 'First headline show', venue: 'Club Control', city: 'București', date: '2027-02-20', doors: '20:00', capacity: 400, ticketTypes: [{ label: 'General admission', capacity: 400, priceLei: 90 }], saleStatus: 'on_sale' } });
  line(ev.status < 300 && ev.json?.eventId, 'F3 Management books a show', `HTTP ${ev.status}`);
  const cal = (await call('GET', '/artist/calendar', { token: lum })).json;
  line(Boolean(find(cal, (o) => o.title === 'First headline show' && o.status === 'on_track')), 'F3 show is in the artist calendar, on sale');
  line((await eventsSince(lum, lumAt)).events.some((e) => e.type === 'event.created'), 'F3 artist receives event.created');
  // A show reaches the Fan app once the artist has a Fan app page.
  const page = await call('POST', `/management/artists/${artistId}/fan-page`, { token: mgr });
  line(page.status === 200, 'F1 Management creates the Fan app page', `HTTP ${page.status}`);
  const fe = (await call('GET', '/fan/events', { token: fan })).json;
  line(Boolean(find(fe, (o) => o.id === ev.json?.eventId)), 'F3 show is in the Fan app events');
  const me = (await call('GET', '/artist/me', { token: lum })).json;
  line(me?.status === 'roster', 'F1 all six steps done: the artist is on the roster');
}

// ---- Flow 2: slow sales → Disco → campaign → fan buys → results
{
  const alerts = (await call('GET', '/management/alerts', { token: mgr })).json;
  const alert = (Array.isArray(alerts) ? alerts : []).find((a) => a.rule === 'pace_below' && /Iași/.test(a.title + a.detail));
  line(Boolean(alert), 'F2 alert: Iași is behind pace');
  const disco = (await call('GET', `/management/disco?eventId=${alert?.eventId}`, { token: mgr })).json;
  const action = find(disco, (o) => typeof o.templateId === 'string' && /bundle/i.test(JSON.stringify(o)));
  line(Boolean(action), 'F2 Disco suggests the slow sales bundle');
  const draft = await call('POST', '/management/campaigns/draft', { token: mgr, body: { alertKey: alert?.key, templateId: action?.templateId, eventId: alert?.eventId } });
  const campaignId = draft.json?.id ?? draft.json?.campaign?.id;
  line(draft.status < 300 && campaignId, 'F2 campaign drafted', `HTTP ${draft.status}`);
  const fanAt = await cursor(fan);
  const sent = await call('POST', `/management/campaigns/${campaignId}/send`, { token: mgr });
  line(sent.status === 200, 'F2 campaign sent', `HTTP ${sent.status}`);
  const sy = await eventsSince(fan, fanAt);
  line((sy.badges?.inboxUnread ?? 0) >= 1, 'F2 fan badge: inbox unread', `${sy.badges?.inboxUnread}`);
  const inbox = (await call('GET', '/fan/inbox', { token: fan })).json;
  const item = find(inbox, (o) => typeof o.offerId === 'string' && !o.readAt);
  const before = (await call('GET', '/fan/loyalty', { token: fan })).json;
  const claim = await call('POST', `/fan/offers/${item?.offerId}/claim`, { token: fan, body: { qty: 2 } });
  line(claim.status < 300 && claim.json?.ticketIds?.length === 2, 'F2 fan claims 2 tickets', `HTTP ${claim.status}`);
  line(claim.json?.points > (before?.points ?? 0), 'F2 fan earns points', `${before?.points} → ${claim.json?.points}`);
  const res = await call('GET', `/management/campaigns/${campaignId}/results`, { token: mgr });
  line(res.status === 200, 'F2 campaign results load', `HTTP ${res.status}`);
}

// ---- Flow 6: scout spike → Disco → pipeline
{
  const wl = (await call('GET', '/scout/watchlist', { token: sct })).json;
  const spike = wl?.spikes?.[0];
  line(/Ilinca Sava jumped: \+4,100 YouTube subscribers in 24 h/.test(spike?.title ?? ''), 'F6 watchlist spike banner');
  const d = (await call('GET', `/scout/disco?spikeId=${spike?.id}`, { token: sct })).json;
  line(d?.whatISee?.bullets?.length >= 2 && d?.actions?.[0]?.kind === 'log_spike', 'F6 Disco reads the spike');
  const card = (await call('POST', `/scout/spikes/${spike?.id}/log`, { token: sct })).json;
  line(/^Spike logged today · \+4,100 YouTube subs/.test(card?.lastActivity ?? ''), 'F6 pipeline card: spike logged', card?.lastActivity ?? '');
}

// ---- Flow 7: follow → Management counts
{
  const artists = (await call('GET', '/fan/artists', { token: fan })).json;
  const target = (Array.isArray(artists) ? artists : []).find((a) => a.following === false) ?? artists?.[0];
  const mgrAt = await cursor(mgr);
  const f = target?.following ? await call('DELETE', `/fan/follows/${target.id}`, { token: fan }) : await call('POST', `/fan/follows/${target?.id}`, { token: fan });
  line(f.status < 300, 'F7 fan changes a follow', `HTTP ${f.status}`);
  line((await eventsSince(mgr, mgrAt)).events.some((e) => e.type === 'follow.changed'), 'F7 Management receives follow.changed');
}

// ---- Flow 5: footage (storage and the face service; no real face is used)
{
  const mine = (await call('GET', '/fan/footage', { token: fan })).json;
  if (!mine?.available || !arg('--jpeg')) {
    console.log(`SKIP  F5 footage  ${mine?.available ? 'no --jpeg given' : 'storage or face service not configured here'}`);
  } else {
    const jpeg = readFileSync(arg('--jpeg'));
    await call('PATCH', '/fan/footage/consent', { token: fan, body: { optIn: true } });
    const enrol = await call('POST', '/fan/footage/face', { token: fan, body: { imageBase64: jpeg.toString('base64') } });
    line(enrol.json?.enrolled === false && /No face found/.test(enrol.json?.problem ?? ''), 'F5 API → storage → face service → answer', enrol.json?.problem ?? `HTTP ${enrol.status}`);
    const shows = (await call('GET', '/management/shows', { token: mgr })).json;
    const show = (Array.isArray(shows) ? shows : []).find((s) => /Arcadia showcase/.test(s.label));
    const up = await call('POST', '/management/media/upload-url', { token: mgr, body: { showId: show?.showId, kind: 'photo', filename: 'flow-test.jpg', contentType: 'image/jpeg' } });
    const put = up.json?.uploadUrl ? await fetch(up.json.uploadUrl, { method: 'PUT', headers: up.json.headers, body: jpeg }) : { status: 0 };
    line(put.status === 200, 'F5 media uploads to the bucket with the signed URL', `HTTP ${put.status}`);
    const done = await call('POST', `/management/media/${up.json?.mediaId}/complete`, { token: mgr, body: {} });
    line(done.status === 200 && typeof done.json?.matchedFans === 'number', 'F5 upload completes; Management sees a count only', `HTTP ${done.status}`);
    const clips = (await call('GET', `/artist/footage/${show?.showId}`, { token: art })).json;
    const clip = clips?.clips?.find((c) => c.mediaId === up.json?.mediaId);
    const got = clip?.url ? await fetch(clip.url) : { status: 0 };
    line(got.status === 200, 'F5 artist opens the file through a signed URL', `HTTP ${got.status}`);
    const del = await call('DELETE', `/management/media/${up.json?.mediaId}`, { token: mgr });
    const gone = clip?.url ? await fetch(clip.url) : { status: 0 };
    line(del.status === 200 && gone.status !== 200, 'F5 test file removed from the bucket', `HTTP ${gone.status}`);
    await call('PATCH', '/fan/footage/consent', { token: fan, body: { optIn: false } });
  }
}

line((await reset()).status < 300, 'demo reset (after)');
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
