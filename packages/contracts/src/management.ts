import { z } from 'zod';
import { AiBullets, Filters, Tier } from './common';

// Management domain (API.md §3). Money is integer lei; percentages are 0–100.

// ---------- shared ----------
export const FiltersQuery = z.object({
  period: z.enum(['today', 'week', 'month', 'quarter', '90d', '28d', 'custom', 'sales_window']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  artists: z.string().optional(),
  events: z.string().optional(),
});
export type FiltersQuery = z.infer<typeof FiltersQuery>;

export const FilterOptions = z.object({
  now: z.string(),
  demoData: z.boolean(),
  artists: z.array(z.object({ id: z.string(), name: z.string(), slug: z.string(), status: z.string() })),
  events: z.array(z.object({ id: z.string(), label: z.string(), artistId: z.string(), city: z.string(), venue: z.string(), startsAt: z.string(), salesOpenAt: z.string() })),
});
export type FilterOptions = z.infer<typeof FilterOptions>;

export const EventStatus = z.enum(['on_track', 'behind', 'at_risk', 'sold_out', 'past']);
export const EventMetrics = z.object({
  id: z.string(), artistId: z.string(), artist: z.string(), title: z.string().nullable(), city: z.string(), venue: z.string(), startsAt: z.string(),
  day: z.string(), month: z.string(), capacity: z.number(), sold: z.number(), revenueLei: z.number(), soldPct: z.number(),
  daysOut: z.number(), weeksOut: z.number(), usualPct: z.number().nullable(), pace: z.number().nullable(), status: EventStatus,
});
export type EventMetrics = z.infer<typeof EventMetrics>;

export const AlertRule = z.enum(['pace_below', 'release_no_push', 'news_flag']);
export const Alert = z.object({
  key: z.string(), rule: AlertRule, severity: z.enum(['danger', 'warning', 'info']), title: z.string(), detail: z.string(),
  eventId: z.string().nullable(), artistId: z.string().nullable(), releaseId: z.string().nullable(), newsId: z.string().nullable(),
  templateIds: z.array(z.string()), metrics: z.record(z.string(), z.unknown()),
});
export type Alert = z.infer<typeof Alert>;

export const AlertsQuery = z.object({
  scope: z.string().optional(), eventId: z.guid().optional(), artistId: z.guid().optional(),
  releaseId: z.guid().optional(), newsId: z.guid().optional(),
});

export const Delta = z.object({ value: z.number(), previous: z.number().nullable(), deltaPct: z.number().nullable() });
export type Delta = z.infer<typeof Delta>;

export const NewsItem = z.object({
  id: z.string(), headline: z.string(), source: z.string(), sourceType: z.string(), kind: z.string(), artist: z.string().nullable(), artistId: z.string().nullable(),
  publishedAt: z.string(), category: z.enum(['risk', 'promo', 'positive', 'negative', 'neutral']), sentiment: z.number(), risk: z.enum(['low', 'medium', 'high']),
  summary: z.string(), reach: z.number().nullable(), shares: z.number().nullable(), mentions: z.number().nullable(), stat: z.string(), aiAnalysed: z.boolean(), watched: z.boolean(),
});
export type NewsItem = z.infer<typeof NewsItem>;

// ---------- overview / events ----------
export const OverviewSales = z.object({
  demoData: z.boolean(), filters: Filters, footnote: z.string(),
  kpis: z.object({
    ticketRevenue: Delta, ticketsSold: Delta, avgSellThrough: z.object({ value: z.number(), deltaPts: z.number().nullable() }), addonRevenue: Delta,
    showsBehindPace: z.object({ value: z.number(), cities: z.array(z.string()) }),
  }),
  revenueChart: z.object({ series: z.array(z.object({ label: z.string(), current: z.number().nullable(), previous: z.number().nullable() })), note: z.string() }),
  upcoming: z.array(EventMetrics), needsAction: z.array(Alert), news: z.array(NewsItem),
});
export type OverviewSales = z.infer<typeof OverviewSales>;

export const EventAnalytics = z.object({
  demoData: z.boolean(), event: EventMetrics, subtitle: z.string(),
  kpis: z.object({
    sold: z.object({ value: z.number(), pctOfCapacity: z.number() }),
    revenue: z.object({ value: z.number(), last7: z.number() }),
    pace: z.object({ pct: z.number().nullable(), deltaPts: z.number().nullable(), usualPct: z.number().nullable() }),
    forecast: z.object({ pct: z.number().nullable(), tickets: z.number().nullable() }),
    addonAttach: z.object({ pct: z.number().nullable(), revenue: z.number() }),
  }),
  last7: z.object({ tickets: z.number(), usual: z.number().nullable() }),
  paceChart: z.object({ points: z.array(z.object({ daysOut: z.number(), date: z.string(), actual: z.number().nullable(), usual: z.number().nullable(), forecast: z.number().nullable() })), note: z.string().nullable() }),
  ticketTypes: z.array(z.object({ key: z.string(), label: z.string(), priceLei: z.number(), capacity: z.number(), sold: z.number(), pct: z.number() })),
  buyersByTier: z.object({ tiers: z.array(z.object({ tier: Tier, buyers: z.number(), pct: z.number() })), matched: z.number(), notInFanApp: z.number(), total: z.number() }),
  streamingCities: z.object({ source: z.string(), cities: z.array(z.object({ city: z.string(), sharePct: z.number(), listeners: z.number(), rank: z.number(), isEventCity: z.boolean() })) }),
  alerts: z.array(Alert),
});
export type EventAnalytics = z.infer<typeof EventAnalytics>;

// ---------- Disco ----------
export const DiscoSuggestion = z.object({
  templateId: z.string(), templateName: z.string(), type: z.enum(['push', 'offer']), title: z.string(), subtitle: z.string(), audienceCount: z.number(),
  eventId: z.string().nullable(), impact: z.string(), forecast: z.object({ low: z.number(), high: z.number(), unit: z.enum(['tickets', 'opens']) }),
  benchmark: z.string().nullable(), confidence: z.enum(['high', 'medium', 'low']),
});
export type DiscoSuggestion = z.infer<typeof DiscoSuggestion>;
export const DiscoPanel = z.object({
  items: z.array(z.object({ alert: Alert, whatISee: AiBullets, suggestions: z.array(DiscoSuggestion) })),
  suggestionCount: z.number(), actionsThisMonth: z.number(), model: z.string().nullable(),
});
export type DiscoPanel = z.infer<typeof DiscoPanel>;
export const DiscoQuery = z.object({ eventId: z.guid().optional(), artistId: z.guid().optional(), releaseId: z.guid().optional(), newsId: z.guid().optional() });

// ---------- templates and campaigns ----------
export const Trigger = z.object({ rule: AlertRule, params: z.record(z.string(), z.unknown()).default({}) });
export const AudienceRules = z.strictObject({
  follows_artist: z.boolean().default(true), bought_before: z.boolean().default(false), tiers: z.array(Tier).min(1),
  exclude_event_ticket_holders: z.boolean().default(false), push_opt_in: z.literal(true).default(true),
});
export type AudienceRules = z.infer<typeof AudienceRules>;
export const OfferSpec = z.strictObject({
  kind: z.enum(['early_access', 'perk', 'discount', 'bundle']), title: z.string().min(1).max(160), detail: z.string().max(400).default(''),
  window_hours: z.number().int().min(1).max(720), discount_pct: z.number().int().min(1).max(90).nullable().default(null),
  per_fan_limit: z.number().int().min(1).max(8).default(2), total_cap: z.number().int().min(1).nullable().default(null),
  ticket_type: z.string().nullable().default(null), loyalty_bonus: z.number().int().min(0).max(500).default(0),
});
export type OfferSpec = z.infer<typeof OfferSpec>;
export const Message = z.strictObject({ title: z.string().min(1).max(160), body: z.string().min(1).max(600) });
export const Guardrails = z.object({ max_one_offer_per_days: z.number().int().min(0).max(90), no_offers_last_days: z.number().int().min(0).max(30), manager_review: z.literal(true) });

export const Template = z.object({
  id: z.string(), name: z.string(), type: z.enum(['push', 'offer']), enabled: z.boolean(), triggers: z.array(Trigger), audience: AudienceRules,
  offer: OfferSpec.nullable(), message: Message, guardrails: Guardrails, isSeed: z.boolean(), createdAt: z.string(), updatedAt: z.string().nullable(),
  sent: z.number(), lastSent: z.string().nullable(),
});
export type Template = z.infer<typeof Template>;
export const TemplateBody = z.strictObject({
  name: z.string().min(1).max(120), type: z.enum(['push', 'offer']), enabled: z.boolean().default(true), triggers: z.array(Trigger).default([]),
  audience: AudienceRules, offer: OfferSpec.nullable().default(null), message: Message,
  guardrails: z.object({ max_one_offer_per_days: z.number().int().min(0).max(90).default(14), no_offers_last_days: z.number().int().min(0).max(30).default(3), manager_review: z.boolean().optional() }).default({ max_one_offer_per_days: 14, no_offers_last_days: 3 }),
});
// Written out, not TemplateBody.partial(): defaults would fill in fields a patch did not send.
export const TemplatePatch = z.strictObject({
  name: z.string().min(1).max(120).optional(), type: z.enum(['push', 'offer']).optional(), enabled: z.boolean().optional(), triggers: z.array(Trigger).optional(),
  audience: AudienceRules.optional(), offer: OfferSpec.nullable().optional(), message: Message.optional(),
  guardrails: z.object({ max_one_offer_per_days: z.number().int().min(0).max(90).optional(), no_offers_last_days: z.number().int().min(0).max(30).optional(), manager_review: z.boolean().optional() }).optional(),
});
export const TemplatesList = z.object({
  templates: z.array(Template),
  sample: z.object({ artist: z.string(), city: z.string(), date: z.string(), venue: z.string(), price: z.string(), tier: z.string(), release: z.string(), next_show: z.string() }),
  variables: z.array(z.string()),
});
export type TemplatesList = z.infer<typeof TemplatesList>;
export const TemplateAudienceBody = z.strictObject({ audience: AudienceRules });
export const TemplateAudience = z.object({ total: z.number(), tiers: z.array(z.object({ tier: Tier, count: z.number() })), perArtist: z.array(z.object({ artistId: z.string(), artist: z.string(), count: z.number() })) });

export const ByTier = z.array(z.object({ tier: Tier, count: z.number() }));
export const Campaign = z.object({
  id: z.string(), name: z.string(), type: z.enum(['push', 'offer']), status: z.enum(['draft', 'sent']), title: z.string(), body: z.string(), draftedByAi: z.boolean(),
  audienceRules: AudienceRules, audienceCount: z.number(), audienceByTier: ByTier, offer: OfferSpec.nullable(),
  channels: z.object({ notification: z.boolean(), eventBanner: z.boolean() }), validUntil: z.string().nullable(),
  forecast: z.object({ unit: z.enum(['tickets', 'opens']), low: z.number(), high: z.number(), basis: z.string(), ceiling: z.string().nullable() }).nullable(),
  sentAt: z.string().nullable(), createdAt: z.string(),
  template: z.object({ id: z.string(), name: z.string(), guardrails: Guardrails }).nullable(),
  event: EventMetrics.nullable(), artist: z.object({ id: z.string(), name: z.string() }).nullable(), deliveryNote: z.string(),
});
export type Campaign = z.infer<typeof Campaign>;
export const CampaignDraftBody = z.strictObject({ alertKey: z.string().max(120).optional(), templateId: z.guid(), eventId: z.guid().optional(), artistId: z.guid().optional() });
export const CampaignPatch = z.strictObject({
  audienceRules: AudienceRules.optional(), offer: OfferSpec.nullable().optional(), title: z.string().min(1).max(160).optional(), body: z.string().min(1).max(600).optional(),
  channels: z.strictObject({ notification: z.literal(true).optional(), eventBanner: z.boolean() }).optional(), name: z.string().min(1).max(160).optional(),
});
export const CampaignAudienceBody = z.strictObject({ audienceRules: AudienceRules });
export const CampaignAudience = z.object({ count: z.number(), byTier: ByTier });
export const CampaignListItem = z.object({
  id: z.string(), name: z.string(), type: z.enum(['push', 'offer']), status: z.enum(['draft', 'sent']), template: z.string().nullable(), artist: z.string().nullable(),
  audienceCount: z.number(), sentAt: z.string().nullable(), createdAt: z.string(), draftedByAi: z.boolean(), past: z.boolean(),
  delivered: z.number(), opened: z.number(), converted: z.number(),
});
export type CampaignListItem = z.infer<typeof CampaignListItem>;
export const CampaignResults = z.object({
  simulated: z.boolean(), speed: z.number(), hoursElapsed: z.number(), complete: z.boolean(),
  kpis: z.object({ audience: z.number(), delivered: z.number(), deliveredPct: z.number(), opened: z.number(), openRatePct: z.number(), tickets: z.number(), revenue: z.number(), forecastLabel: z.string().nullable() }),
  chart: z.object({ series: z.array(z.object({ hour: z.number(), campaign: z.number().nullable(), typical: z.number() })), note: z.string() }),
  whoBought: z.array(z.object({ tier: Tier, tickets: z.number(), buyers: z.number(), delivered: z.number(), ratePct: z.number() })),
  byTicketType: z.array(z.object({ key: z.string(), label: z.string(), tickets: z.number() })),
  addonIncluded: z.string().nullable(), event: EventMetrics.nullable(), wasPct: z.number().nullable(), wasPace: z.number().nullable(),
  followUp: z.object({ tier: Tier, ratePct: z.number(), audience: z.number(), text: z.string() }).nullable(),
});
export type CampaignResults = z.infer<typeof CampaignResults>;

// ---------- analytics ----------
const Change = z.number().nullable();
export const SongListItem = z.object({ id: z.string(), title: z.string(), artist: z.string(), artistId: z.string(), releasedOn: z.string(), plays: z.number(), changePct: Change });
export type SongListItem = z.infer<typeof SongListItem>;
const Kpi = z.object({ key: z.string(), label: z.string(), value: z.number(), changePct: Change, sub: z.string().nullable() });
const AnalyticsBase = { demoData: z.boolean(), source: z.string(), filters: Filters };
export const ChannelsView = z.object({
  ...AnalyticsBase,
  kpis: z.object({ total: z.object({ value: z.number(), changePct: Change }), channels: z.array(z.object({ channel: z.string(), label: z.string(), value: z.number(), changePct: Change })) }),
  bars: z.array(z.object({ label: z.string(), from: z.string(), to: z.string(), spotify: z.number(), youtube: z.number(), apple_music: z.number() })),
  table: z.array(z.object({ channel: z.string(), label: z.string(), plays: z.number(), changePct: Change, listeners: z.number().nullable(), topSong: z.string().nullable(), sharePct: z.number() })),
  topSongs: z.array(SongListItem), insights: AiBullets,
});
export type ChannelsView = z.infer<typeof ChannelsView>;
export const ReleasesView = z.object({
  ...AnalyticsBase,
  releases: z.array(z.object({ id: z.string(), title: z.string(), kind: z.string(), artist: z.string(), artistId: z.string(), releasedOn: z.string(), days: z.number(), plays: z.number(), prevTitle: z.string().nullable(), changePct: Change })),
});
export type ReleasesView = z.infer<typeof ReleasesView>;
export const ReleaseDetail = z.object({
  demoData: z.boolean(), source: z.string(),
  release: z.object({ id: z.string(), title: z.string(), kind: z.string(), artist: z.string(), artistId: z.string(), releasedOn: z.string(), days: z.number(), trackId: z.string(), prevTitle: z.string().nullable() }),
  kpis: z.object({
    plays: z.object({ value: z.number(), changePct: Change }), saveRate: z.object({ value: z.number(), labelAvg: z.number().nullable() }),
    playlistReach: z.object({ value: z.number(), playlists: z.number() }), shazams: z.object({ value: z.number() }), shortViews: z.object({ value: z.number() }),
  }),
  chart: z.object({ points: z.array(z.object({ day: z.number(), current: z.number().nullable(), previous: z.number().nullable() })), note: z.string() }),
  split: z.array(z.object({ channel: z.string(), label: z.string(), plays: z.number() })), alert: Alert.nullable(),
});
export type ReleaseDetail = z.infer<typeof ReleaseDetail>;
export const ChannelQuery = FiltersQuery.extend({ channel: z.enum(['spotify', 'apple_music', 'youtube']).default('spotify') });
export const SongsView = z.object({ ...AnalyticsBase, channel: z.string(), songs: z.array(SongListItem) });
export type SongsView = z.infer<typeof SongsView>;
const TrackRef = z.object({ id: z.string(), title: z.string(), artist: z.string(), artistId: z.string(), releasedOn: z.string() });
export const SongDetail = z.object({
  ...AnalyticsBase, channel: z.string(), track: TrackRef, kpis: z.array(Kpi),
  chart: z.object({ points: z.array(z.object({ date: z.string(), label: z.string(), track: z.number(), average: z.number().nullable() })), note: z.string() }),
  sources: z.array(z.object({ label: z.string(), sharePct: z.number() })),
  playlists: z.array(z.object({ name: z.string(), kind: z.string(), followers: z.number().nullable(), since: z.string().nullable() })),
  cities: z.array(z.object({ city: z.string(), value: z.number(), sharePct: z.number() })), citiesLabel: z.string(), insights: AiBullets.nullable(),
});
export type SongDetail = z.infer<typeof SongDetail>;
export const YouTubeView = z.object({
  ...AnalyticsBase, kpis: z.array(Kpi),
  videos: z.array(z.object({ id: z.string(), title: z.string(), kind: z.string(), artist: z.string(), durationSec: z.number(), publishedAt: z.string(), views: z.number(), changePct: Change })),
  insights: AiBullets,
});
export type YouTubeView = z.infer<typeof YouTubeView>;
export const VideoDetail = z.object({
  ...AnalyticsBase,
  video: z.object({ id: z.string(), title: z.string(), kind: z.string(), artist: z.string(), durationSec: z.number(), publishedAt: z.string(), views: z.number(), watchMinutes: z.number(), avgViewSec: z.number().nullable(), trackId: z.string().nullable() }),
  chart: z.object({ points: z.array(z.object({ date: z.string(), label: z.string(), views: z.number() })), note: z.string() }),
  retention: z.array(z.object({ label: z.string(), pct: z.number() })), traffic: z.array(z.object({ label: z.string(), sharePct: z.number() })),
});
export type VideoDetail = z.infer<typeof VideoDetail>;
export const SongAllChannels = z.object({
  demoData: z.boolean(), source: z.string(), track: TrackRef,
  kpis: z.object({
    total: z.number(), spotify: z.object({ plays: z.number(), saveRate: z.number() }),
    youtube: z.object({ video: z.number(), shorts: z.number(), at30: z.number().nullable() }),
    apple: z.object({ plays: z.number(), changePct: Change }), shazams: z.object({ value: z.number(), topCity: z.string().nullable() }),
  }),
  bars: z.array(z.object({ label: z.string(), from: z.string(), spotify: z.number(), youtube: z.number(), apple_music: z.number() })), bucketDays: z.number(),
  table: z.array(z.object({ channel: z.string(), label: z.string(), plays: z.number(), listeners: z.number().nullable(), engagement: z.string(), trendPct: Change })),
  fanApp: z.object({ announced: z.boolean(), followers: z.number(), lastPush: z.string().nullable(), alert: Alert.nullable() }), insights: AiBullets,
});
export type SongAllChannels = z.infer<typeof SongAllChannels>;

// ---------- news ----------
export const NewsQuery = FiltersQuery.extend({ tone: z.enum(['all', 'risk', 'promo', 'positive', 'negative', 'neutral']).default('all') });
export const NewsFeed = z.object({
  demoData: z.boolean(), filters: Filters, tone: z.string(),
  header: z.object({ mentions: z.number(), sources: z.number(), sourceTypes: z.array(z.string()) }),
  counts: z.object({ all: z.number(), risk: z.number(), promo: z.number(), positive: z.number(), negative: z.number(), neutral: z.number() }),
  items: z.array(NewsItem), toneByArtist: z.array(z.object({ artist: z.string(), mentions: z.number(), okPct: z.number() })), digest: AiBullets,
  analysis: z.object({ total: z.number(), analysed: z.number(), model: z.string().nullable(), available: z.boolean(), running: z.boolean() }),
});
export type NewsFeed = z.infer<typeof NewsFeed>;
export const NewsDetail = z.object({
  item: NewsItem.extend({ body: z.string(), author: z.string().nullable(), url: z.string().nullable() }),
  analysis: z.object({ overview: z.array(z.string()), likelyImpact: z.string().nullable(), model: z.string().nullable(), aiAnalysed: z.boolean(), analysedAt: z.string().nullable() }),
  trend: z.enum(['spreading', 'steady', 'fading']).nullable(),
  timeline: z.object({ title: z.string(), points: z.array(z.object({ at: z.string(), n: z.number() })) }),
  actions: z.object({ alertKey: z.string().nullable(), push: z.object({ templateId: z.string(), template: z.string() }).nullable(), offer: z.object({ templateId: z.string(), template: z.string() }).nullable(), followers: z.number() }),
});
export type NewsDetail = z.infer<typeof NewsDetail>;
export const NewsAnalyseBody = z.strictObject({ force: z.boolean().optional() });

// ---------- fans, roster, signings ----------
export const FansOverview = z.object({
  demoData: z.boolean(), filters: Filters,
  kpis: z.object({
    users: z.object({ value: z.number(), newInPeriod: z.number(), growthPct: z.number().nullable() }), active30: z.object({ value: z.number(), pct: z.number() }),
    repeat: z.object({ pct: z.number(), attendees: z.number() }), gold: z.object({ value: z.number(), pct: z.number() }), following: z.object({ value: z.number(), pct: z.number() }),
  }),
  tiers: z.array(z.object({ tier: Tier, users: z.number(), sharePct: z.number(), showsPerYear: z.number(), addonAttachPct: z.number(), offerConversionPct: z.number().nullable(), avgSpendLei: z.number().nullable() })),
  cities: z.array(z.object({ city: z.string(), listeners: z.number() })), citiesLabel: z.string(),
  topFans: z.array(z.object({ tag: z.string(), tier: Tier, shows: z.number(), addons: z.number(), upcoming: z.number() })), insights: AiBullets,
});
export type FansOverview = z.infer<typeof FansOverview>;
export const RosterView = z.object({
  demoData: z.boolean(), filters: Filters,
  rows: z.array(z.object({
    id: z.string(), name: z.string(), genre: z.string().nullable(), status: z.string(), monthlyListeners: z.number().nullable(), growthPct: z.number().nullable(),
    upcomingShows: z.number(), avgSellThrough: z.number().nullable(), ticketRevenueLei: z.number(), followers: z.number(), newsTonePct: z.number().nullable(), newsMentions: z.number(),
    lastRelease: z.object({ title: z.string(), releasedOn: z.string(), changePct: z.number().nullable() }).nullable(), onboarding: z.object({ done: z.number(), total: z.number() }).nullable(),
  })),
  insights: AiBullets, footnote: z.string(),
});
export type RosterView = z.infer<typeof RosterView>;
export const OnboardingStep = z.object({
  step: z.string(), status: z.enum(['done', 'pending', 'waiting']), title: z.string(), detail: z.string(),
  action: z.enum(['view_scout_profile', 'resend_invite', 'create_fan_page', 'add_event']).nullable(), actionUrl: z.string().nullable(),
});
export const Signings = z.object({
  items: z.array(z.object({
    artistId: z.string(), name: z.string(), initials: z.string(), genre: z.string().nullable(), city: z.string().nullable(), signedAt: z.string().nullable(), deal: z.string().nullable(),
    scout: z.object({ name: z.string(), scoreAtSigning: z.number().nullable(), prospectId: z.string().nullable() }), done: z.number(), total: z.literal(6), waitingOnArtist: z.number(),
    banner: z.string(), steps: z.array(OnboardingStep),
  })),
});
export type Signings = z.infer<typeof Signings>;
export const CreateEvent = z.strictObject({
  artistId: z.guid(), title: z.string().max(120).default(''), venue: z.string().min(1).max(120), city: z.string().min(1).max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), doors: z.string().regex(/^\d{2}:\d{2}$/), setTime: z.string().max(24).default(''),
  capacity: z.number().int().min(1).max(200000),
  ticketTypes: z.array(z.strictObject({ key: z.string().min(1).max(40).optional(), label: z.string().min(1).max(80), capacity: z.number().int().min(1), priceLei: z.number().int().min(0) })).min(1).max(6),
  saleStatus: z.enum(['draft', 'on_sale']), notifyFollowers: z.boolean().default(false),
});
export type CreateEvent = z.infer<typeof CreateEvent>;
export const SchedulePatch = z.strictObject({
  title: z.string().min(1).max(160).optional(), setTime: z.string().max(24).optional(),
  dayPlan: z.array(z.strictObject({ time: z.string().max(8), title: z.string().max(80), detail: z.string().max(200).default('') })).max(20).optional(),
  contacts: z.array(z.strictObject({ role: z.string().max(60), name: z.string().max(80), phone: z.string().max(40) })).max(10).optional(),
  riders: z.array(z.strictObject({ kind: z.string().max(40), status: z.enum(['approved', 'open', 'pending']), detail: z.string().max(200).default('') })).max(10).optional(),
});

export type EventStatus = z.infer<typeof EventStatus>;
export type AlertRule = z.infer<typeof AlertRule>;
export type AlertsQuery = z.infer<typeof AlertsQuery>;
export type DiscoQuery = z.infer<typeof DiscoQuery>;
export type Trigger = z.infer<typeof Trigger>;
export type Message = z.infer<typeof Message>;
export type Guardrails = z.infer<typeof Guardrails>;
export type TemplateBody = z.infer<typeof TemplateBody>;
export type TemplatePatch = z.infer<typeof TemplatePatch>;
export type TemplateAudienceBody = z.infer<typeof TemplateAudienceBody>;
export type TemplateAudience = z.infer<typeof TemplateAudience>;
export type ByTier = z.infer<typeof ByTier>;
export type CampaignDraftBody = z.infer<typeof CampaignDraftBody>;
export type CampaignPatch = z.infer<typeof CampaignPatch>;
export type CampaignAudienceBody = z.infer<typeof CampaignAudienceBody>;
export type CampaignAudience = z.infer<typeof CampaignAudience>;
export type NewsAnalyseBody = z.infer<typeof NewsAnalyseBody>;
export type OnboardingStep = z.infer<typeof OnboardingStep>;
export type SchedulePatch = z.infer<typeof SchedulePatch>;
export type NewsQuery = z.infer<typeof NewsQuery>;
export type ChannelQuery = z.infer<typeof ChannelQuery>;
