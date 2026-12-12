import { z } from 'zod';
import { AiBullets, Metric } from './common';

// Artist app (API §5). No money, no fan or loyalty data, no campaigns anywhere in these shapes.

export const InvitePreview = z.object({
  code: z.string(), artistName: z.string(), initials: z.string(), invitedBy: z.string(), emailMasked: z.string(),
  status: z.enum(['valid', 'accepted', 'expired']),
});
export type InvitePreview = z.infer<typeof InvitePreview>;
export const AcceptBody = z.strictObject({ password: z.string().min(10, 'Use at least 10 characters').max(200) });
export type AcceptBody = z.infer<typeof AcceptBody>;

export const Platform = z.enum(['spotify_for_artists', 'youtube', 'apple_music_for_artists', 'tiktok']);
export type Platform = z.infer<typeof Platform>;
export const ArtistMe = z.object({
  artistId: z.guid(), name: z.string(), initials: z.string(), genre: z.string().nullable(), basedIn: z.string().nullable(), manager: z.string().nullable(),
  bio: z.string().nullable(), photoUrl: z.string().nullable(), status: z.enum(['roster', 'onboarding']),
  onboarding: z.object({ step: z.enum(['account', 'profile', 'connect', 'done']), completed: z.boolean() }),
  platforms: z.array(z.object({
    platform: Platform, label: z.string(), status: z.enum(['connected', 'not_connected', 'automatic']), handle: z.string().nullable(), description: z.string(),
  })),
});
export type ArtistMe = z.infer<typeof ArtistMe>;
export const MePatch = z.strictObject({
  genre: z.string().trim().min(1).max(60).optional(), basedIn: z.string().trim().min(1).max(80).optional(), bio: z.string().trim().max(240).optional(),
});
export type MePatch = z.infer<typeof MePatch>;
export const PhotoBody = z.strictObject({ imageBase64: z.string().min(100) });
export type PhotoBody = z.infer<typeof PhotoBody>;

export const ScheduleStatus = z.enum(['on_track', 'behind', 'not_on_sale', 'festival', 'sold_out', 'past']);
export const ScheduleItem = z.object({
  id: z.guid(), kind: z.string(), title: z.string(), venue: z.string().nullable(), city: z.string().nullable(), startsAt: z.string(), dateLabel: z.string(),
  setTime: z.string().nullable(), status: ScheduleStatus, statusLabel: z.string(),
  /** Percent of capacity sold. Never revenue. */
  soldPct: z.number().nullable(), capacity: z.number().nullable(), onSaleAt: z.string().nullable(),
});
export type ScheduleItem = z.infer<typeof ScheduleItem>;
export const ShowDetail = ScheduleItem.extend({
  dayPlan: z.array(z.object({ time: z.string(), title: z.string(), detail: z.string().nullable() })),
  contacts: z.array(z.object({ role: z.string(), name: z.string(), phone: z.string().nullable() })),
  riders: z.array(z.object({ kind: z.string(), status: z.string(), detail: z.string().nullable() })),
  footer: z.string(),
});
export type ShowDetail = z.infer<typeof ShowDetail>;
export const CalendarQuery = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });
export type CalendarQuery = z.infer<typeof CalendarQuery>;
export const Calendar = z.object({ months: z.array(z.object({ label: z.string(), items: z.array(ScheduleItem) })) });
export type Calendar = z.infer<typeof Calendar>;

export const NewsTone = z.enum(['all', 'positive', 'promo', 'neutral', 'heads_up']);
export const ArtistNewsItem = z.object({
  id: z.guid(), category: z.enum(['positive', 'promo', 'neutral', 'heads_up']), categoryLabel: z.string(), sourceType: z.string(), source: z.string(),
  ageLabel: z.string(), publishedAt: z.string(), headline: z.string(), aiSummary: z.string(), reachLabel: z.string().nullable(),
});
export type ArtistNewsItem = z.infer<typeof ArtistNewsItem>;
export const NewsQuery = z.object({ tone: NewsTone.default('all') });
export type NewsQuery = z.infer<typeof NewsQuery>;
export const ArtistNews = z.object({ weekCount: z.number(), counts: z.record(z.string(), z.number()), items: z.array(ArtistNewsItem), footer: z.string() });
export type ArtistNews = z.infer<typeof ArtistNews>;
export const ArtistNewsDetail = ArtistNewsItem.extend({
  excerpt: z.string(), originalUrl: z.string().nullable(), overview: AiBullets, reach: z.number().nullable(),
  sentiment: z.object({ value: z.number(), label: z.string() }), otherOutlets: z.array(z.string()), footer: z.string(),
});
export type ArtistNewsDetail = z.infer<typeof ArtistNewsDetail>;

export const Kpi = z.object({ key: z.string(), label: z.string(), metric: Metric, sub: z.string().nullish() });
export const WeekPoint = z.object({ week: z.string(), from: z.string(), you: z.number(), average: z.number() });
/** A clip from one of the artist's shows. Filled in by the footage module. */
export const HomeClip = z.object({ id: z.string(), title: z.string(), thumbUrl: z.string().nullable(), durationS: z.number().nullable() });
export type HomeClip = z.infer<typeof HomeClip>;
export const ArtistHome = z.object({
  greeting: z.string(), dateLabel: z.string(), firstDay: z.boolean(),
  nextShow: ShowDetail.extend({ inDays: z.number() }).nullable(),
  highlight: z.object({ title: z.string(), body: z.string(), trackId: z.guid().nullable() }).nullable(),
  kpis: z.array(Kpi), trend: z.object({ weeks: z.array(WeekPoint), annotation: z.string().nullable() }),
  upcoming: z.array(ScheduleItem), news: z.array(ArtistNewsItem),
  footage: z.object({ showLabel: z.string(), count: z.number(), clips: z.array(HomeClip) }).nullable(),
  checklist: z.array(z.object({ label: z.string(), done: z.boolean() })).nullable(),
});
export type ArtistHome = z.infer<typeof ArtistHome>;

export const Channel = z.enum(['all', 'spotify', 'apple_music', 'youtube']);
export type Channel = z.infer<typeof Channel>;
export const PerformanceQuery = z.object({ channel: Channel.default('all'), period: z.literal('28d').default('28d') });
export type PerformanceQuery = z.infer<typeof PerformanceQuery>;
export const ArtistPerformance = z.object({
  channel: Channel, channelLabel: z.string(), periodLabel: z.string(), kpis: z.array(Kpi),
  callout: z.object({ title: z.string(), body: z.string() }).nullable(),
  weekly: z.array(WeekPoint), weeklyAnnotation: z.string().nullable(),
  topSongs: z.array(z.object({ trackId: z.guid(), title: z.string(), releasedLabel: z.string(), plays: z.number(), changePct: z.number().nullable() })),
  /** Streaming listeners by city. Never where ticket buyers live. */
  topCities: z.array(z.object({ city: z.string(), sharePct: z.number(), listeners: z.number() })), citiesSource: z.string(),
  channelShare: z.array(z.object({ channel: z.string(), label: z.string(), sharePct: z.number() })),
  whatChanged: AiBullets, source: z.string(), demoData: z.boolean(),
});
export type ArtistPerformance = z.infer<typeof ArtistPerformance>;

export const ArtistSong = z.object({
  trackId: z.guid(), title: z.string(), subtitle: z.string(), kpis: z.array(Kpi),
  daily: z.array(z.object({ day: z.string(), label: z.string(), plays: z.number(), previousRelease: z.number().nullable() })),
  previousReleaseTitle: z.string().nullable(), annotation: z.string().nullable(),
  spotifySources: z.array(z.object({ label: z.string(), sharePct: z.number() })),
  playlists: z.array(z.object({ name: z.string(), kind: z.string(), detail: z.string() })),
  shazamCities: z.array(z.object({ city: z.string(), count: z.number(), changePct: z.number().nullable() })),
  tiktok: z.object({ body: z.string(), source: z.string() }).nullable(),
  whatTheNumbersSay: AiBullets, source: z.string(), demoData: z.boolean(),
});
export type ArtistSong = z.infer<typeof ArtistSong>;
