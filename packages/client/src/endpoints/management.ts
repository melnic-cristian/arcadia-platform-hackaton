import type { ApiClient } from '../http';
import type * as m from '../../../contracts/src/management';

type Filters = Partial<m.FiltersQuery>;
type Channel = 'spotify' | 'youtube' | 'apple_music';

/** Every Management call. Screens use these (with the keys in query-keys.ts), never raw URLs. */
export const managementApi = (api: ApiClient) => ({
  filters: () => api.get<m.FilterOptions>('/management/filters'),
  overviewSales: (f: Filters = {}) => api.get<m.OverviewSales>('/management/overview/sales', f),
  alerts: (q: Partial<m.AlertsQuery> = {}) => api.get<m.Alert[]>('/management/alerts', q),
  events: (f: Filters = {}) => api.get<m.EventMetrics[]>('/management/events', f),
  event: (id: string) => api.get<m.EventAnalytics>(`/management/events/${id}`),
  disco: (q: Partial<m.DiscoQuery> = {}) => api.get<m.DiscoPanel>('/management/disco', q),

  draftCampaign: (body: m.CampaignDraftBody) => api.post<m.Campaign>('/management/campaigns/draft', body),
  campaigns: () => api.get<m.CampaignListItem[]>('/management/campaigns'),
  campaign: (id: string) => api.get<m.Campaign>(`/management/campaigns/${id}`),
  patchCampaign: (id: string, body: m.CampaignPatch) => api.patch<m.Campaign>(`/management/campaigns/${id}`, body),
  deleteCampaign: (id: string) => api.del<{ ok: true }>(`/management/campaigns/${id}`),
  campaignAudience: (id: string, body: m.CampaignAudienceBody) => api.post<m.CampaignAudience>(`/management/campaigns/${id}/audience`, body),
  rewriteCampaign: (id: string) => api.post<m.Campaign>(`/management/campaigns/${id}/rewrite`),
  sendCampaign: (id: string) => api.post<m.Campaign>(`/management/campaigns/${id}/send`),
  campaignResults: (id: string) => api.get<m.CampaignResults>(`/management/campaigns/${id}/results`),
  followUpCampaign: (id: string) => api.post<m.Campaign>(`/management/campaigns/${id}/follow-up`),

  channels: (f: Filters = {}) => api.get<m.ChannelsView>('/management/analytics/channels', f),
  releases: (f: Filters = {}) => api.get<m.ReleasesView>('/management/analytics/releases', f),
  release: (id: string) => api.get<m.ReleaseDetail>(`/management/analytics/releases/${id}`),
  songs: (channel: Channel, f: Filters = {}) => api.get<m.SongsView>('/management/analytics/tracks', { ...f, channel }),
  song: (id: string, channel: Channel, f: Filters = {}) => api.get<m.SongDetail>(`/management/analytics/tracks/${id}`, { ...f, channel }),
  songAllChannels: (id: string) => api.get<m.SongAllChannels>(`/management/analytics/tracks/${id}/all`),
  youtube: (f: Filters = {}) => api.get<m.YouTubeView>('/management/analytics/youtube', f),
  video: (id: string, f: Filters = {}) => api.get<m.VideoDetail>(`/management/analytics/videos/${id}`, f),

  templates: () => api.get<m.TemplatesList>('/management/templates'),
  createTemplate: (body: m.TemplateBody) => api.post<m.Template>('/management/templates', body),
  patchTemplate: (id: string, body: m.TemplatePatch) => api.patch<m.Template>(`/management/templates/${id}`, body),
  deleteTemplate: (id: string) => api.del<{ ok: true }>(`/management/templates/${id}`),
  templateAudience: (body: m.TemplateAudienceBody) => api.post<m.TemplateAudience>('/management/templates/audience', body),
  testTemplate: (id: string) => api.post<{ ok: true; campaignId: string }>(`/management/templates/${id}/test`),

  news: (q: Partial<m.NewsQuery> = {}) => api.get<m.NewsFeed>('/management/news', q),
  newsItem: (id: string) => api.get<m.NewsDetail>(`/management/news/${id}`),
  watchStory: (id: string) => api.post<{ watched: boolean }>(`/management/news/${id}/watch`),
  analyseNews: (force = false) => api.post<{ queued: number }>('/management/news/analyse', { force }),

  fans: (f: Filters = {}) => api.get<m.FansOverview>('/management/fans', f),
  goldOffer: () => api.post<m.Campaign>('/management/fans/gold-offer'),
  roster: (f: Filters = {}) => api.get<m.RosterView>('/management/roster', f),
  signings: () => api.get<m.Signings>('/management/signings'),
  resendInvite: (artistId: string) => api.post<{ sentAt: string }>(`/management/artists/${artistId}/invite/resend`),
  createFanPage: (artistId: string) => api.post<{ ok: true }>(`/management/artists/${artistId}/fan-page`),
  createEvent: (body: m.CreateEvent) => api.post<{ eventId: string | null; scheduleId: string }>('/management/events', body),
  patchSchedule: (id: string, body: m.SchedulePatch) => api.patch<{ ok: true }>(`/management/schedule/${id}`, body),
});
