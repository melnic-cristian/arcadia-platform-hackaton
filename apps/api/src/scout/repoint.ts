import { closePool, db } from '../core/db';

// npm run scout:repoint -- "<persona>" deezer:<id> youtube:<channelId> lastfm:<name>
// Points a seeded persona at a real artist's provider ids. The persona keeps its fictional name; the next
// provider run writes real current values on top of its demo history. Ids go to scout_provider_refs only.
const PROVIDERS = ['deezer', 'youtube', 'lastfm'];

async function main(): Promise<void> {
  const [persona, ...refs] = process.argv.slice(2);
  if (!persona || !refs.length) throw new Error('usage: npm run scout:repoint -- "<persona>" deezer:<id> [youtube:<channelId>] [lastfm:<name>]');
  const p = await db.one<{ id: string; pseudonym: string }>(`select id, pseudonym from scout_prospects where lower(pseudonym) = lower($1)`, [persona]);
  if (!p) throw new Error('No prospect with that name');
  for (const ref of refs) {
    const i = ref.indexOf(':');
    const provider = ref.slice(0, i);
    const externalId = ref.slice(i + 1);
    if (i < 1 || !externalId || !PROVIDERS.includes(provider)) throw new Error(`Unknown reference. Providers: ${PROVIDERS.join(', ')}`);
    await db.exec(`delete from scout_provider_refs where prospect_id = $1 and provider = $2`, [p.id, provider]);
    await db.exec(`insert into scout_provider_refs (prospect_id, provider, external_id) values ($1, $2, $3)`, [p.id, provider, externalId]);
    console.log(`${p.pseudonym}: ${provider} reference saved`);
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : 'failed'); process.exitCode = 1; }).finally(() => closePool());
