import type { ApiClient } from '../http';
import type * as f from '../../../contracts/src/footage';

/** Footage calls for the Fan, Management and Artist apps. Media is uploaded straight to storage with the URL from `uploadUrl`. */
export const footageApi = (api: ApiClient) => ({
  // Fan
  setConsent: (optIn: boolean) => api.patch<{ optIn: boolean }>('/fan/footage/consent', { optIn }),
  addFace: (imageBase64: string) => api.post<f.FaceResult>('/fan/footage/face', { imageBase64 }),
  deleteFace: () => api.del<{ ok: true }>('/fan/footage/face'),
  mine: () => api.get<f.FanFootage>('/fan/footage'),
  markSeen: (showId: string) => api.post<{ ok: true }>('/fan/footage/seen', { showId }),
  hide: (mediaId: string) => api.post<{ ok: true }>(`/fan/footage/${mediaId}/hide`),
  // Management
  shows: () => api.get<{ showId: string; label: string; date: string; media: number }[]>('/management/shows'),
  uploadUrl: (body: f.UploadUrlBody) => api.post<f.UploadUrl>('/management/media/upload-url', body),
  completeUpload: (mediaId: string, body: f.CompleteBody = {}) => api.post<f.MediaAdminRow>(`/management/media/${mediaId}/complete`, body),
  removeMedia: (mediaId: string) => api.del<{ ok: true }>(`/management/media/${mediaId}`),
  showMedia: (showId: string) => api.get<f.MediaAdminRow[]>(`/management/shows/${showId}/media`),
  // Artist
  artistShows: () => api.get<f.ArtistFootage>('/artist/footage'),
  artistShow: (showId: string) => api.get<f.ArtistFootageShow>(`/artist/footage/${showId}`),
});
