import { z } from 'zod';
import { AiBullets, Metric } from './common';

// Talent scout shapes (API.md §4). Every identity here is fictional; numbers carry their source and a demo flag.
export const Stage = z.enum(['discovered', 'contacted', 'negotiating', 'signed', 'passed']);
export type Stage = z.infer<typeof Stage>;
export const OutreachMethod = z.enum(['youtube_business_email', 'instagram_dm', 'linktree_form', 'phone_other', 'management_email']);
export type OutreachMethod = z.infer<typeof OutreachMethod>;
const PeriodKey = z.enum(['7d', '30d', '90d']);

export const ProspectRow = z.object({
  id: z.string(), pseudonym: z.string(), initials: z.string(), genre: z.string().nullable(), city: z.string().nullable(), regionTag: z.string().nullable(),
  score: z.number().nullable(), headline: z.string().nullable(), headlineAi: z.boolean(),
  /** Current value of the main follower metric, with its growth over the chosen period in `change` (per cent). */
  growth30: Metric.nullable(), growthLabel: z.string(), stage: Stage.nullable(), watching: z.boolean(), demo: z.boolean(),
});
export type ProspectRow = z.infer<typeof ProspectRow>;

export const DiscoverQuery = z.strictObject({
  q: z.string().max(80).optional(), period: PeriodKey.default('30d'), genres: z.string().max(400).optional(), regions: z.string().max(60).optional(),
  risingOn: z.string().max(80).optional(), minScore: z.coerce.number().int().min(0).max(100).optional(), label: z.enum(['unsigned', 'any']).default('unsigned'),
  sort: z.enum(['score', 'growth', 'newest']).default('score'), cursor: z.string().max(20).optional(),
});
export type DiscoverQuery = z.infer<typeof DiscoverQuery>;
export const Discover = z.object({
  kpis: z.object({ tracked: z.number(), newThisWeek: z.number(), breakingOut: z.number(), onWatchlist: z.number(), spikedToday: z.number(), inPipeline: z.number(), negotiating: z.number() }),
  facets: z.object({ genres: z.array(z.object({ genre: z.string(), count: z.number() })) }),
  matching: z.number(), items: z.array(ProspectRow), next: z.string().nullable(), updatedAt: z.string().nullable(), demoData: z.boolean(),
});
export type Discover = z.infer<typeof Discover>;

const Point = z.object({ date: z.string(), value: z.number() });
export const ProspectProfile = ProspectRow.extend({
  firstReleaseOn: z.string().nullable(), metrics: z.record(z.string(), Metric.extend({ label: z.string() })),
  series: z.object({
    metric: z.string(), label: z.string(), points: z.array(Point), median: z.array(Point),
    annotation: z.object({ date: z.string(), text: z.string(), ai: z.boolean() }).nullable(),
  }).nullable(),
  releases: z.array(z.object({
    id: z.string(), title: z.string(), kind: z.string(), tracks: z.number(), releasedOn: z.string(), plays: z.number().nullable(), playsGrowthPct: z.number().nullable(), demo: z.boolean(),
  })),
  labelStatus: z.string(), labelVerdict: z.string(), labelEvidence: z.array(z.object({ source: z.string(), finding: z.string(), verdict: z.string() })),
  why: AiBullets, scoreBreakdown: z.record(z.string(), z.unknown()).nullable(), stageSince: z.string().nullable(),
});
export type ProspectProfile = z.infer<typeof ProspectProfile>;

export const CompareQuery = z.strictObject({ ids: z.string().min(1).max(200) });
export const Compare = z.object({ prospects: z.array(ProspectRow), rows: z.array(z.object({ signal: z.string(), values: z.array(z.string().nullable()) })), standsOut: AiBullets });
export type Compare = z.infer<typeof Compare>;
export const SearchQuery = z.strictObject({ q: z.string().trim().min(1).max(80) });
export const SearchRow = ProspectRow.extend({ inPipeline: z.boolean(), belowFilters: z.boolean() });
export type SearchRow = z.infer<typeof SearchRow>;

export const Spike = z.object({
  id: z.string(), prospectId: z.string(), pseudonym: z.string(), metric: z.string(), delta: z.number(), multiple: z.number(), windowHours: z.number(), title: z.string(),
  detectedAt: z.string(), loggedAt: z.string().nullable(),
});
export type Spike = z.infer<typeof Spike>;
export const WatchlistQuery = z.strictObject({ period: PeriodKey.default('30d') });
export const Watchlist = z.object({ items: z.array(ProspectRow.extend({ note: z.string().nullable(), spike: Spike.nullable() })), spikes: z.array(Spike) });
export type Watchlist = z.infer<typeof Watchlist>;

export const DiscoQuery = z.strictObject({ spikeId: z.guid() });
export const ScoutDisco = z.object({
  spikeId: z.string(), prospectId: z.string(), heading: z.string(), whatISee: AiBullets,
  actions: z.array(z.object({ kind: z.enum(['log_spike', 'add_to_pipeline', 'compare', 'open_contacts']), label: z.string(), withIds: z.array(z.string()).optional() })),
});
export type ScoutDisco = z.infer<typeof ScoutDisco>;

export const PipelineCard = ProspectRow.extend({ daysInStage: z.number(), lastActivity: z.string(), signedArtistId: z.string().nullable() });
export type PipelineCard = z.infer<typeof PipelineCard>;
export const Pipeline = z.object({ columns: z.array(z.object({ stage: Stage, cards: z.array(PipelineCard) })), total: z.number() });
export type Pipeline = z.infer<typeof Pipeline>;
export const LogEntry = z.object({
  id: z.string(), kind: z.string(), method: z.string().nullable(), note: z.string().nullable(), at: z.string(), by: z.string().nullable(), fromDisco: z.boolean(),
  /** Ready-to-show line, e.g. "Outreach · YouTube business e-mail". */
  text: z.string(),
});
export type LogEntry = z.infer<typeof LogEntry>;
export const ContactMethod = z.object({ kind: z.string(), label: z.string(), display: z.string(), source: z.string(), confidence: z.enum(['high', 'medium', 'low']) });
export type ContactMethod = z.infer<typeof ContactMethod>;
export const CardDetail = z.object({ card: PipelineCard, log: z.array(LogEntry), contacts: z.array(ContactMethod) });
export type CardDetail = z.infer<typeof CardDetail>;

export const StageBody = z.strictObject({ stage: z.enum(['discovered', 'contacted', 'negotiating', 'passed']).nullable() });
export type StageBody = z.infer<typeof StageBody>;
export const NoteBody = z.strictObject({ note: z.string().trim().min(1).max(1000) });
export type NoteBody = z.infer<typeof NoteBody>;
export const OutreachBody = z.strictObject({
  method: OutreachMethod, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), stageAfter: z.enum(['discovered', 'contacted', 'negotiating']), note: z.string().trim().max(1000).optional(),
});
export type OutreachBody = z.infer<typeof OutreachBody>;
export const TrackBody = z.strictObject({ url: z.string().trim().min(4).max(400), startIn: z.enum(['discovered']).optional() });
export type TrackBody = z.infer<typeof TrackBody>;
export const TrackResult = z.object({ status: z.enum(['tracked', 'already_tracked', 'queued', 'unsupported']), prospect: ProspectRow.nullable(), message: z.string() });
export type TrackResult = z.infer<typeof TrackResult>;
export const SignBody = z.strictObject({
  signedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), deal: z.string().trim().min(1).max(120), labelManager: z.string().trim().min(1).max(80), inviteEmail: z.string().email().max(255),
});
export type SignBody = z.infer<typeof SignBody>;
export const SignResult = z.object({ artistId: z.string(), inviteId: z.string(), inviteUrl: z.string(), onboardingDone: z.number() });
export type SignResult = z.infer<typeof SignResult>;

export const SignedRow = z.object({
  prospectId: z.string(), artistId: z.string(), pseudonym: z.string(), initials: z.string(), genre: z.string().nullable(), city: z.string().nullable(), signedAt: z.string(),
  deal: z.string().nullable(), scoutName: z.string(), scoreAtSigning: z.number().nullable(),
  /** inviteUrl is there until the artist has joined: the Signed page shows it as a link and a QR code. */
  invite: z.object({ status: z.enum(['not_opened', 'opened', 'accepted']), sentTo: z.string(), sentAt: z.string(), inviteUrl: z.string().nullable() }).nullable(),
  streamingData: z.enum(['waiting', 'connected']), onboardingDone: z.number(),
});
export type SignedRow = z.infer<typeof SignedRow>;

export const ProviderStatus = z.object({
  provider: z.string(), label: z.string(), enabled: z.boolean(),
  lastRun: z.object({ at: z.string(), status: z.string(), prospects: z.number(), metrics: z.number() }).nullable(), metrics: z.array(z.string()),
});
export type ProviderStatus = z.infer<typeof ProviderStatus>;
export const RunBody = z.strictObject({ provider: z.string().max(16).optional() });
export type WatchlistQuery = z.infer<typeof WatchlistQuery>;
export type RunBody = z.infer<typeof RunBody>;
