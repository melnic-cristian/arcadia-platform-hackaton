import { config } from '../core/config';

// The only caller of the face service. It is reached on the private network with a shared key.
export const faceReady = (): boolean => Boolean(config().FACE_SERVICE_URL && config().FACE_INTERNAL_KEY);

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = 20_000): Promise<T> {
  const c = config();
  if (!faceReady()) throw new Error('face service not configured');
  const res = await fetch(`${c.FACE_SERVICE_URL!.replace(/\/$/, '')}${path}`, {
    method, headers: { 'content-type': 'application/json', 'x-internal-key': c.FACE_INTERNAL_KEY! },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`face service answered ${res.status}`);
  return (await res.json()) as T;
}

export const face = {
  health: () => call<{ ok: boolean; model: string; threshold: number | null }>('GET', '/health', undefined, 5000),
  enroll: (userId: string, keys: string[]) => call<{ results: { key: string; ok: boolean; problem?: string }[]; references: number }>('POST', '/enroll', { user_id: userId, keys }),
  scan: (body: { media_ids?: string[]; show_id?: string }) => call<{ job_id: string }>('POST', '/scan', body),
  scanUser: (userId: string, showIds: string[]) => call<{ matches: number; ms: number }>('POST', '/scan-user', { user_id: userId, show_ids: showIds }, 60_000),
  job: (id: string) => call<{ status: 'queued' | 'running' | 'done' | 'failed'; done: number; total: number }>('GET', `/jobs/${id}`, undefined, 5000),
};
