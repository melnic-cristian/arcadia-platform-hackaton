import type { ApiClient } from '../http';
import type * as a from '../../../contracts/src/artist';
import type { Session } from '../../../contracts/src/auth';

/** Every Artist app call. Screens use these (with the keys in query-keys.ts), never raw URLs. */
export const artistApi = (api: ApiClient) => ({
  invite: (code: string) => api.get<a.InvitePreview>(`/artist/invites/${encodeURIComponent(code)}`),
  acceptInvite: (code: string, body: a.AcceptBody) => api.post<Session>(`/artist/invites/${encodeURIComponent(code)}/accept`, body),
  me: () => api.get<a.ArtistMe>('/artist/me'),
  updateMe: (body: a.MePatch) => api.patch<a.ArtistMe>('/artist/me', body),
  setPhoto: (body: a.PhotoBody) => api.post<a.ArtistMe>('/artist/me/photo', body),
  connect: (platform: a.Platform) => api.post<a.ArtistMe>(`/artist/platforms/${platform}/connect`),
  completeOnboarding: () => api.post<a.ArtistMe>('/artist/onboarding/complete'),
  home: () => api.get<a.ArtistHome>('/artist/home'),
  calendar: (q: a.CalendarQuery = {}) => api.get<a.Calendar>('/artist/calendar', q),
  show: (id: string) => api.get<a.ShowDetail>(`/artist/calendar/${id}`),
  performance: (channel: a.Channel = 'all') => api.get<a.ArtistPerformance>('/artist/performance', { channel }),
  song: (trackId: string) => api.get<a.ArtistSong>(`/artist/songs/${trackId}`),
  news: (tone: a.NewsQuery['tone'] = 'all') => api.get<a.ArtistNews>('/artist/news', { tone }),
  newsItem: (id: string) => api.get<a.ArtistNewsDetail>(`/artist/news/${id}`),
});
