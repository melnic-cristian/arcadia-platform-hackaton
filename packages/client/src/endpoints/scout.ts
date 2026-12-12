import type { ApiClient } from '../http';
import type * as s from '../../../contracts/src/scout';

/** Every Scout app call. Screens use these (with the keys in query-keys.ts), never raw URLs. */
export const scoutApi = (api: ApiClient) => ({
  discover: (q: Partial<s.DiscoverQuery> = {}) => api.get<s.Discover>('/scout/discover', q),
  prospect: (id: string) => api.get<s.ProspectProfile>(`/scout/prospects/${id}`),
  compare: (ids: string[]) => api.get<s.Compare>('/scout/compare', { ids: ids.join(',') }),
  search: (q: string) => api.get<s.SearchRow[]>('/scout/search', { q }),
  watchlist: (period: s.WatchlistQuery['period'] = '30d') => api.get<s.Watchlist>('/scout/watchlist', { period }),
  watch: (id: string) => api.post<{ watching: boolean }>(`/scout/watchlist/${id}`),
  unwatch: (id: string) => api.del<{ watching: boolean }>(`/scout/watchlist/${id}`),
  disco: (spikeId: string) => api.get<s.ScoutDisco>('/scout/disco', { spikeId }),
  logSpike: (spikeId: string) => api.post<s.PipelineCard>(`/scout/spikes/${spikeId}/log`),
  pipeline: () => api.get<s.Pipeline>('/scout/pipeline'),
  card: (id: string) => api.get<s.CardDetail>(`/scout/prospects/${id}/card`),
  setStage: (id: string, body: s.StageBody) => api.patch<s.PipelineCard | null>(`/scout/prospects/${id}/stage`, body),
  addNote: (id: string, body: s.NoteBody) => api.post<s.CardDetail>(`/scout/prospects/${id}/notes`, body),
  logOutreach: (id: string, body: s.OutreachBody) => api.post<s.CardDetail>(`/scout/prospects/${id}/outreach`, body),
  track: (body: s.TrackBody) => api.post<s.TrackResult>('/scout/prospects/track', body),
  sign: (id: string, body: s.SignBody) => api.post<s.SignResult>(`/scout/prospects/${id}/sign`, body),
  signed: () => api.get<s.SignedRow[]>('/scout/signed'),
  resendInvite: (id: string) => api.post<{ sentAt: string }>(`/scout/prospects/${id}/invite/resend`),
  providers: () => api.get<s.ProviderStatus[]>('/scout/providers'),
  runProviders: (body: s.RunBody = {}) => api.post<{ runIds: string[] }>('/scout/providers/run', body),
});
