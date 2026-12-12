import type { SeedModule } from '../src/core/boot';
import type { Q } from '../src/core/db';
import { hash01, seedId } from '../src/core/ids';
import { allocate } from './core';
import { ARTISTS, ArtistKey, artistId } from './core-data';

// SEED.md §8. Every outlet and handle is fictional. Analysis rows are the fallback (model = null),
// so the news pages work with no API key.

const DEMO_NOW_MS = Date.parse('2026-12-12T08:00:00Z');
const at = (hoursAgo: number) => new Date(DEMO_NOW_MS - hoursAgo * 3_600_000).toISOString();
export const newsId = (key: string | number) => seedId('news-' + key);

interface Featured {
  n: number; artist: ArtistKey; headline: string; source: string; type: string; author: string | null; url: string | null;
  reach: number; shares: number | null; mentions: number | null; hours: number;
  category: string; sentiment: number; risk: string; promoFlag?: boolean;
  body: string; summary: string; overview: string[]; impact: string;
  /** shape of the mentions timeline: where the peak is (0–1) */
  peak: number;
}

const FEATURED: Featured[] = [
  { n: 1, artist: 'mira-vale', headline: 'Mira Vale confirmed for Dunărea Sound Festival 2027 main stage', source: 'Ritm Magazine', type: 'press', author: 'Ana Dobre', url: 'https://ritm-magazine.example/stiri/mira-vale-dunarea-sound-2027',
    reach: 210_000, shares: 1800, mentions: null, hours: 2, category: 'promo', sentiment: 0.78, risk: 'low', promoFlag: true, peak: 0.9,
    body: 'Dunărea Sound Festival has announced Mira Vale for its main stage on 18 July 2027 in Galați. The organisers call the booking one of the three headline names of the first wave. Mira Vale closes the Paper Lanterns tour in București on 20 December and plays Iași in March.',
    summary: 'A main-stage festival booking, announced by the festival itself and picked up by the music press. It is recent and still being shared.',
    overview: ['Dunărea Sound Festival confirmed Mira Vale for the main stage on 18 July 2027.', 'Ritm Magazine reaches about 210K readers; the story has 1.8K shares in 2 hours.', 'The article mentions the București closing night and the Iași show.'],
    impact: 'A timely reason to write to Mira Vale followers while two shows are on sale.' },
  { n: 2, artist: 'silva', headline: 'Viral TikTok claims SILVA will cancel the winter show', source: 'TikTok', type: 'tiktok', author: '@noapte.in.chisinau', url: 'https://tiktok.example/@noapte.in.chisinau/video/7391',
    reach: 41_000, shares: 2300, mentions: 620, hours: 6, category: 'risk', sentiment: -0.52, risk: 'medium', peak: 0.85,
    body: 'A video posted by @noapte.in.chisinau says SILVA "is about to cancel" the 28 December show in București, citing "someone from the venue". No source is named and neither the artist nor the label has commented. The video has been reposted by gossip accounts.',
    summary: 'An unverified cancellation claim about the 28 December show, with no named source and no official answer yet. It is spreading through reposts.',
    overview: ['The claim: the 28 December București show will be cancelled. No source is named.', '41K views, 2.3K shares and 620 comments in 6 hours; two gossip accounts reposted it.', 'There is no official statement from SILVA or the label yet.'],
    impact: 'Ticket holders may ask for refunds or stop buying unless the label answers; the show is 75% sold.' },
  { n: 3, artist: 'silva', headline: 'Fans complain about the SILVA winter show ticket queue', source: 'Instagram', type: 'instagram', author: null, url: null,
    reach: 1100, shares: 40, mentions: 1100, hours: 5, category: 'negative', sentiment: -0.34, risk: 'low', peak: 0.6,
    body: 'Comments under SILVA\'s latest post complain about a long online queue when balcony tickets were released this week. Several people say they waited more than 30 minutes; a few say the page timed out.',
    summary: 'Ordinary complaints about the online ticket queue for balcony seats. Annoyed, but not spreading beyond the comment thread.',
    overview: ['About 1.1K comments mention the queue for balcony tickets.', 'Most complaints are about waiting more than 30 minutes.', 'The thread has 40 shares; it stays on SILVA\'s own post.'],
    impact: 'Low risk; worth a short reply from the ticketing team.' },
  { n: 4, artist: 'kosta', headline: 'Radio Vibe FM puts Club Volta on its A-list', source: 'Radio Vibe FM', type: 'radio', author: 'Music desk', url: 'https://radiovibe.example/playlist/a-list',
    reach: 540_000, shares: 120, mentions: null, hours: 20, category: 'positive', sentiment: 0.64, risk: 'low', promoFlag: true, peak: 0.3,
    body: 'Radio Vibe FM added "Club Volta" by KOSTA to its A-list rotation this week, which means the track is played about eight times a day. The station\'s weekly audience is about 540K listeners.',
    summary: 'National radio A-list rotation for Club Volta, about eight plays a day. Good news with a wide audience.',
    overview: ['Club Volta joined the Radio Vibe FM A-list this week.', 'A-list tracks are played about eight times a day to roughly 540K weekly listeners.', 'KOSTA plays Club Volta in București on 9 January and Timișoara on 7 February.'],
    impact: 'Supports Club Volta streams; a possible moment to announce the release in the Fan app.' },
  { n: 5, artist: 'kosta', headline: 'Club Volta drop becomes a TikTok dance trend', source: 'TikTok', type: 'tiktok', author: '@dans.de.club', url: 'https://tiktok.example/@dans.de.club/video/7388',
    reach: 880_000, shares: 5200, mentions: 3900, hours: 30, category: 'promo', sentiment: 0.71, risk: 'low', promoFlag: true, peak: 0.55,
    body: 'A dance to the drop of "Club Volta" started by @dans.de.club has been copied in about 3.9K videos. The original has 880K views. Most videos use the official 15-second sound.',
    summary: 'A dance trend on the Club Volta drop: about 3.9K videos use the sound and the original has 880K views. Still growing after 30 hours.',
    overview: ['About 3.9K TikTok videos use the Club Volta drop.', 'The original video by @dans.de.club has 880K views and 5.2K shares.', 'Club Volta streams rose in the same days — a correlation, not proof.'],
    impact: 'A newsworthy moment for KOSTA followers; the release has not been announced in the Fan app.' },
  { n: 6, artist: 'kosta', headline: 'Is the KOSTA Timișoara show still happening?', source: 'Reddit r/muzicaRO', type: 'reddit', author: 'u/banat_beats', url: 'https://reddit.example/r/muzicaRO/comments/kosta_timisoara',
    reach: 7800, shares: 12, mentions: 46, hours: 26, category: 'risk', sentiment: -0.18, risk: 'low', peak: 0.4,
    body: 'A thread asks whether the 7 February show at Sala Capitol is still on, because "there are so many tickets left". Replies are mixed: some say it is too early to tell, one claims the venue told them it might move to a smaller room.',
    summary: 'A small thread questions whether the Timișoara show will go ahead, because many tickets are left. One unverified reply mentions a venue change.',
    overview: ['46 comments on r/muzicaRO; the thread has about 7.8K views.', 'The doubt comes from the number of tickets still on sale.', 'One reply claims a move to a smaller room; no source.'],
    impact: 'Low reach, but it touches a show that is behind its usual pace.' },
  { n: 7, artist: 'the-northline', headline: 'Review: The Northline\'s "Northbound" is their warmest record yet', source: 'Scena Locală', type: 'press', author: 'Mihai Ene', url: 'https://scena-locala.example/recenzii/northline-northbound',
    reach: 96_000, shares: 310, mentions: null, hours: 40, category: 'positive', sentiment: 0.69, risk: 'low', peak: 0.25,
    body: 'Scena Locală reviews "Northbound" and calls it the band\'s warmest record yet, praising the guitar work and the chorus. The review gives it four stars out of five and recommends the BT Arena show.',
    summary: 'A four-star review that praises the songwriting and recommends the BT Arena show.',
    overview: ['Scena Locală gives Northbound four stars out of five.', 'The review reaches about 96K readers and has 310 shares.', 'It recommends the 13 December BT Arena show.'],
    impact: 'Good for the band\'s image; no action needed.' },
  { n: 8, artist: 'the-northline', headline: 'Anyone selling a Northline BT Arena ticket?', source: 'Reddit r/cluj', type: 'reddit', author: 'u/somes_side', url: 'https://reddit.example/r/cluj/comments/northline_bt_arena',
    reach: 15_000, shares: 30, mentions: 120, hours: 18, category: 'neutral', sentiment: 0.12, risk: 'low', peak: 0.5,
    body: 'A thread on r/cluj asks for spare tickets to the 13 December show, now that golden circle is almost gone. About 120 comments, mostly people looking for tickets or offering one at face value.',
    summary: 'People looking for spare tickets to the BT Arena show. A sign of demand, neutral in tone.',
    overview: ['About 120 comments from people looking for or offering tickets.', 'The show is 96% sold.', 'Most offers are at face value.'],
    impact: 'Confirms demand for the Cluj show; nothing to do.' },
  { n: 9, artist: 'mira-vale', headline: 'Mira Vale on the morning show: "Iași feels like a second home"', source: 'Radio Vibe FM', type: 'radio', author: 'Morning show', url: 'https://radiovibe.example/matinal/mira-vale',
    reach: 320_000, shares: 90, mentions: null, hours: 50, category: 'positive', sentiment: 0.58, risk: 'low', promoFlag: true, peak: 0.2,
    body: 'Mira Vale was a guest on the Radio Vibe FM morning show and talked about the Paper Lanterns tour. Asked about the spring dates, she said: "Iași feels like a second home, we always stay a day longer."',
    summary: 'A warm national radio interview in which Mira Vale talks about the tour and mentions Iași.',
    overview: ['Morning show interview, about 320K listeners.', 'She talked about the tour closing night and the spring dates.', 'Quote: "Iași feels like a second home."'],
    impact: 'A friendly quote that could support the Iași show message.' },
  { n: 10, artist: 'mira-vale', headline: 'Paper Lanterns video: fans ask for a Moldova date', source: 'YouTube', type: 'youtube', author: null, url: null,
    reach: 1400, shares: 0, mentions: 260, hours: 70, category: 'positive', sentiment: 0.47, risk: 'low', peak: 0.35,
    body: 'In the comments of the "Paper Lanterns" official video, about 260 comments ask for a show in Moldova. Several mention the October night in Chișinău.',
    summary: 'About 260 comments under the Paper Lanterns video ask for another date in Moldova.',
    overview: ['About 260 comments ask for a Moldova date.', 'Several mention the Chișinău show in October.', 'Chișinău is one of Mira Vale\'s top streaming cities.'],
    impact: 'Useful when planning the next tour leg.' },
  { n: 11, artist: 'the-northline', headline: 'Some fans unhappy with Arena Hall sound at last show', source: 'Instagram', type: 'instagram', author: null, url: null,
    reach: 900, shares: 5, mentions: 80, hours: 90, category: 'negative', sentiment: -0.29, risk: 'low', peak: 0.3,
    body: 'About 80 comments under a venue post say the sound at the back of Arena Hall was muddy at a recent show. Some ask whether it will be fixed before The Northline play there in January.',
    summary: 'A small number of complaints about the sound at the back of Arena Hall, ahead of the January show.',
    overview: ['About 80 comments mention the sound at the back of the hall.', 'The thread has 5 shares.', 'The Northline play Arena Hall on 24 January.'],
    impact: 'Worth passing to the production team; low reach.' },
  { n: 12, artist: 'silva', headline: 'SILVA teases a new single with a 20-second clip', source: 'Instagram', type: 'instagram', author: '@silva.music', url: 'https://instagram.example/p/silva-teaser',
    reach: 52_000, shares: 600, mentions: 900, hours: 110, category: 'positive', sentiment: 0.62, risk: 'low', peak: 0.2,
    body: 'SILVA posted a 20-second clip of an unreleased song, recorded with a string trio. The post has about 900 comments, most of them asking for a release date.',
    summary: 'A teaser for an unreleased song got a warm response; most comments ask for a release date.',
    overview: ['The 20-second clip reached about 52K accounts.', 'About 900 comments and 600 shares.', 'Most comments ask when the single comes out.'],
    impact: 'Positive attention before the winter show.' },
];

type Tone = 'positive' | 'neutral' | 'negative';
/** [source type, source, tone, headline, body, summary] — {artist}, {song}, {city} are filled per item */
const MINOR: [string, string, Tone, string, string, string][] = [
  ['instagram', 'Instagram', 'positive', 'Fans share photos from the last {artist} show', 'Dozens of tagged photos and stories from the latest {artist} show, most of them from the front rows.', 'Fans are sharing photos from the latest show.'],
  ['youtube', 'YouTube', 'positive', 'Comments praise the "{song}" video', 'The newest comments under "{song}" praise the video and the live band.', 'Warm comments under the latest video.'],
  ['tiktok', 'TikTok', 'positive', 'A cover of "{song}" does well on TikTok', 'An acoustic cover of "{song}" by a small account has been shared a few hundred times.', 'A fan cover is getting some attention.'],
  ['press', 'Beat Report', 'positive', '{artist} in "10 acts to see this winter"', 'Beat Report lists {artist} among ten acts to see this winter, with a short paragraph about the live show.', 'Included in a press list of acts to see this winter.'],
  ['radio', 'Radio Est', 'positive', 'Radio Est plays "{song}" in its evening show', 'The regional station played "{song}" in its evening show and mentioned the upcoming dates.', 'A regional radio play with a mention of the tour.'],
  ['reddit', 'Reddit r/muzicaRO', 'positive', 'Thread: best {artist} songs to start with', 'A thread asks which {artist} songs to start with; "{song}" is the most recommended.', 'A friendly recommendation thread.'],
  ['press', 'Cultura Azi', 'neutral', '{artist} listed in this week\'s concert guide', 'Cultura Azi lists the next {artist} date in its weekly concert guide.', 'A listing in a weekly concert guide.'],
  ['reddit', 'Reddit r/muzicaRO', 'neutral', 'What time does {artist} usually go on stage?', 'A short thread asks about set times; replies say about ninety minutes after doors.', 'A practical question about set times.'],
  ['instagram', 'Instagram', 'neutral', 'Fans ask about merch sizes for the {artist} tour', 'Comments ask whether the tour hoodie will be restocked in small sizes.', 'Questions about merch sizes.'],
  ['youtube', 'YouTube', 'neutral', 'Fans ask for a live version of "{song}"', 'Several comments ask for an official live recording of "{song}".', 'Requests for a live recording.'],
  ['radio', 'Radio Vest', 'neutral', 'Radio Vest mentions the {artist} tour dates', 'The station read out the upcoming {artist} dates in its events round-up.', 'Tour dates read out on regional radio.'],
  ['press', 'Zile și Nopți', 'neutral', 'Weekend guide: {artist} among the picks', 'The weekend guide includes {artist} with ticket links and venue details.', 'Included in a weekend guide.'],
  ['instagram', 'Instagram', 'negative', 'Comments: "{song}" sounds too polished', 'A handful of comments say the new single sounds too polished compared with the older songs.', 'A few fans prefer the older sound.'],
  ['reddit', 'Reddit r/muzicaRO', 'negative', 'Resale prices for {artist} tickets annoy fans', 'A thread complains about resale prices well above face value.', 'Complaints about resale prices.'],
  ['youtube', 'YouTube', 'negative', 'Viewers complain about the audio mix in a live clip', 'Comments under a fan-shot clip say the vocals are too low in the mix.', 'Complaints about a fan-shot clip\'s sound.'],
];

const SONG: Record<ArtistKey, string> = { 'mira-vale': 'Paper Lanterns', kosta: 'Club Volta', silva: 'Ash & Linden', 'the-northline': 'Northbound' };
const SENTIMENT: Record<Tone, [number, number]> = { positive: [0.32, 0.66], neutral: [-0.06, 0.16], negative: [-0.44, -0.14] };

function timeline(key: string, total: number, hours: number, peak: number): { at: string; n: number }[] {
  const span = Math.min(Math.max(hours, 6), 48);
  const weights = Array.from({ length: 12 }, (_, i) => {
    const x = (i + 0.5) / 12;
    return Math.exp(-Math.pow((x - peak) / 0.28, 2)) + 0.12 + 0.1 * hash01(`${key}-tl-${i}`);
  });
  const parts = allocate(Math.max(total, 12), weights);
  const start = DEMO_NOW_MS - hours * 3_600_000;
  return parts.map((n, i) => ({ at: new Date(start + ((i + 1) * span * 3_600_000) / 12).toISOString(), n }));
}

async function insertItem(q: Q, r: {
  id: string; artist: ArtistKey; source: string; type: string; author: string | null; url: string | null; headline: string; body: string;
  reach: number | null; shares: number | null; mentions: number | null; publishedAt: string; timeline: unknown; featured: boolean;
  category: string; sentiment: number; risk: string; summary: string; promoFlag: boolean; overview: string[]; impact: string | null;
}): Promise<void> {
  await q.exec(
    `insert into news_items (id, artist_id, source, source_type, author, url, headline, body, reach, shares, mentions, published_at, timeline, featured)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14)
     on conflict (id) do update set headline = excluded.headline, body = excluded.body, reach = excluded.reach, shares = excluded.shares,
       mentions = excluded.mentions, published_at = excluded.published_at, timeline = excluded.timeline, source = excluded.source,
       source_type = excluded.source_type, author = excluded.author, url = excluded.url, featured = excluded.featured`,
    [r.id, artistId(r.artist), r.source, r.type, r.author, r.url, r.headline, r.body, r.reach, r.shares, r.mentions, r.publishedAt, JSON.stringify(r.timeline), r.featured],
  );
  // Fallback analysis: never replaces a row written by the model.
  await q.exec(
    `insert into news_analysis (news_id, category, sentiment, risk, summary, promo_flag, overview, likely_impact, model, analysed_at)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, null, $9)
     on conflict (news_id) do update set category = excluded.category, sentiment = excluded.sentiment, risk = excluded.risk, summary = excluded.summary,
       promo_flag = excluded.promo_flag, overview = excluded.overview, likely_impact = excluded.likely_impact, analysed_at = excluded.analysed_at
     where news_analysis.model is null`,
    [r.id, r.category, r.sentiment, r.risk, r.summary, r.promoFlag, JSON.stringify(r.overview), r.impact, r.publishedAt],
  );
}

async function run(q: Q): Promise<void> {
  await q.exec(`delete from news_items where id not in (select news_id from news_watches)`);
  for (const f of FEATURED) {
    await insertItem(q, {
      id: newsId(f.n), artist: f.artist, source: f.source, type: f.type, author: f.author, url: f.url, headline: f.headline, body: f.body,
      reach: f.reach, shares: f.shares, mentions: f.mentions, publishedAt: at(f.hours),
      timeline: timeline('f' + f.n, f.mentions ?? Math.max(24, Math.round((f.shares ?? 60) / 4)), f.hours, f.peak), featured: true,
      category: f.category, sentiment: f.sentiment, risk: f.risk, summary: f.summary, promoFlag: Boolean(f.promoFlag), overview: f.overview, impact: f.impact,
    });
  }

  // Two smaller SILVA mentions that echo the rumour (they stay negative: only the original is a risk).
  const echoes = [
    { key: 'echo-1', type: 'instagram', source: 'Instagram', author: '@barfa.de.seara', hours: 4, reach: 23_000, shares: 900, mentions: 140,
      headline: 'Gossip account reposts the SILVA cancellation video', body: 'The gossip account @barfa.de.seara reposted the TikTok video claiming the winter show will be cancelled. No new information is added.',
      summary: 'A gossip account reposted the cancellation claim without adding a source.', sentiment: -0.41 },
    { key: 'echo-2', type: 'instagram', source: 'Instagram', author: null, hours: 3, reach: 2600, shares: 15, mentions: 210,
      headline: 'Comments ask SILVA if the winter show is cancelled', body: 'About 210 comments under SILVA\'s latest post ask whether the 28 December show is still happening.',
      summary: 'Fans are asking directly whether the winter show is still on.', sentiment: -0.31 },
  ];
  for (const e of echoes) {
    await insertItem(q, {
      id: newsId(e.key), artist: 'silva', source: e.source, type: e.type, author: e.author, url: null, headline: e.headline, body: e.body,
      reach: e.reach, shares: e.shares, mentions: e.mentions, publishedAt: at(e.hours), timeline: timeline(e.key, e.mentions, e.hours, 0.8), featured: false,
      category: 'negative', sentiment: e.sentiment, risk: 'low', summary: e.summary, promoFlag: false,
      overview: [e.summary, `${e.mentions} mentions so far.`, 'It repeats the claim from the original TikTok video.'], impact: 'Adds reach to the rumour; see the original story.',
    });
  }

  // Smaller mentions: 41 this week (43 with the two above) and 40 the week before, with a slightly lower positive share.
  const plan: { week: 0 | 1; artist: ArtistKey; tone: Tone; i: number }[] = [];
  const thisWeek: Record<ArtistKey, Tone[]> = {
    'mira-vale': ['positive', 'positive', 'positive', 'positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'neutral', 'negative'],
    kosta: ['positive', 'positive', 'positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'neutral', 'negative', 'negative'],
    silva: ['positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'neutral', 'negative'],
    'the-northline': ['positive', 'positive', 'positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'neutral', 'negative', 'negative'],
  };
  // 29 of 39 with sentiment above −0.1 last week (74%) against 43 of 55 this week (78%): tone is up 4 points.
  const lastWeek: Tone[] = ['positive', 'positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'negative', 'negative', 'negative'];
  const lastWeekNorthline: Tone[] = ['positive', 'positive', 'positive', 'positive', 'positive', 'positive', 'neutral', 'neutral', 'negative'];
  for (const a of ARTISTS) {
    thisWeek[a.key].forEach((tone, i) => plan.push({ week: 0, artist: a.key, tone, i }));
    (a.key === 'the-northline' ? lastWeekNorthline : lastWeek).forEach((tone, i) => plan.push({ week: 1, artist: a.key, tone, i }));
  }
  for (const p of plan) {
    const key = `minor-${p.week}-${p.artist}-${p.i}`;
    const pool = MINOR.filter((m) => m[2] === p.tone);
    const [type, source, , headline, body, summary] = pool[Math.floor(hash01(key + '-tpl') * pool.length + p.i) % pool.length];
    const artist = ARTISTS.find((a) => a.key === p.artist)!;
    const fill = (s: string) => s.replace(/\{artist\}/g, artist.name).replace(/\{song\}/g, SONG[p.artist]);
    const hours = p.week === 0 ? 8 + Math.floor(hash01(key + '-h') * 150) : 172 + Math.floor(hash01(key + '-h') * 160);
    const [lo, hi] = SENTIMENT[p.tone];
    const sentiment = Math.round((lo + (hi - lo) * hash01(key + '-s')) * 100) / 100;
    const social = type !== 'press' && type !== 'radio';
    const reach = social ? 400 + Math.floor(hash01(key + '-r') * 9000) : 20_000 + Math.floor(hash01(key + '-r') * 60_000);
    const mentions = social ? 12 + Math.floor(hash01(key + '-m') * 180) : null;
    await insertItem(q, {
      id: newsId(key), artist: p.artist, source, type, author: null, url: null, headline: fill(headline), body: fill(body),
      reach, shares: social ? Math.floor(hash01(key + '-sh') * 60) : Math.floor(hash01(key + '-sh') * 40), mentions, publishedAt: at(hours),
      timeline: timeline(key, mentions ?? 18, Math.min(hours, 48), 0.3 + 0.4 * hash01(key + '-p')), featured: false,
      category: p.tone, sentiment, risk: 'low', summary: fill(summary), promoFlag: false,
      overview: [fill(summary), social ? `${mentions} mentions.` : `${source} reaches about ${Math.round(reach / 1000)}K people.`], impact: null,
    });
  }
}

export const managementNewsSeed: SeedModule = { name: 'management-news', version: '2', run };
