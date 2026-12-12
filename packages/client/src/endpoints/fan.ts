import type { ApiClient } from '../http';
import type * as f from '../../../contracts/src/fan';

/** Every Fan app call. Screens use these (with the keys in query-keys.ts), never raw URLs. */
export const fanApi = (api: ApiClient) => ({
  home: () => api.get<f.FanHome>('/fan/home'),
  events: (q: Partial<f.EventsQuery> = {}) => api.get<f.FanEvents>('/fan/events', q),
  event: (id: string) => api.get<f.FanEventDetail>(`/fan/events/${id}`),
  addons: () => api.get<f.Addon[]>('/fan/addons'),
  quote: (body: f.QuoteBody) => api.post<f.Quote>('/fan/quote', body),
  createOrder: (body: f.OrderBody) => api.post<f.OrderResult>('/fan/orders', body),
  tickets: (scope: 'upcoming' | 'past' = 'upcoming') => api.get<f.FanTicketGroup[]>('/fan/tickets', { scope }),
  ticket: (id: string) => api.get<f.FanTicketDetail>(`/fan/tickets/${id}`),
  inbox: () => api.get<f.Inbox>('/fan/inbox'),
  markRead: (id: string) => api.post<{ ok: true }>(`/fan/inbox/${id}/read`),
  offer: (id: string) => api.get<f.FanOffer>(`/fan/offers/${id}`),
  claimOffer: (id: string, body: f.ClaimBody) => api.post<f.OrderResult>(`/fan/offers/${id}/claim`, body),
  artists: () => api.get<f.FanArtist[]>('/fan/artists'),
  artist: (id: string) => api.get<f.FanArtistProfile>(`/fan/artists/${id}`),
  follow: (artistId: string) => api.post<f.FanArtist>(`/fan/follows/${artistId}`),
  unfollow: (artistId: string) => api.del<f.FanArtist>(`/fan/follows/${artistId}`),
  loyalty: () => api.get<f.Loyalty>('/fan/loyalty'),
});
