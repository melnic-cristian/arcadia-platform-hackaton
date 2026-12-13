import type { ApiClient } from '../http';
import type { DemoCredentials, DemoSocialBody, LoginBody, RegisterBody, Session, SessionUser, UpdateMeBody } from '../../../contracts/src/auth';
import type { Sync } from '../../../contracts/src/sync';

export const platformApi = (api: ApiClient) => ({
  health: () => api.get<{ status: 'ok'; time: string }>('/health'),
  login: (body: LoginBody) => api.post<Session>('/auth/login', body),
  /** Demo only: Google / Apple buttons sign into the demo fan account. */
  demoSocialLogin: (provider: DemoSocialBody['provider']) => api.post<Session>('/auth/demo-social', { provider }),
  /** Test account for the sign-in page of an internal app; 404 when the API has it turned off. */
  demoCredentials: (app: 'management' | 'scout' | 'artist') => api.get<DemoCredentials>(`/auth/demo-credentials/${app}`),
  register: (body: RegisterBody) => api.post<Session>('/auth/register', body),
  me: () => api.get<SessionUser>('/auth/me'),
  updateMe: (body: UpdateMeBody) => api.patch<SessionUser>('/auth/me', body),
  sync: (since: number) => api.get<Sync>('/sync', { since }),
  resetDemo: () => api.post<{ ok: true; hooks: string[] }>('/management/demo/reset'),
  aiStatus: () => api.get<{ model: string; keyPresent: boolean; callsLastHour: number; fallbacksLastHour: number }>('/ai/status'),
});
