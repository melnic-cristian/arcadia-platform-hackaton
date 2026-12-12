import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import type { MediaAdminRow } from '@contracts/footage';
import { errorText, useApi, useToast } from '../lib/api';
import { dayMonth } from '../lib/format';
import { Shell } from '../ui/Shell';
import { TopActions } from '../ui/TopBar';
import { Icon } from '../ui/icons';
import { Button, Card, CardHead, PageHead, ScreenState, StatusBadge, type Tone } from '../ui/ui';

const TYPES: Record<string, 'photo' | 'video'> = { 'image/jpeg': 'photo', 'image/png': 'photo', 'video/mp4': 'video', 'video/quicktime': 'video' };
const SCAN: Record<MediaAdminRow['scanStatus'], { label: string; tone: Tone }> = {
  none: { label: 'No opted-in fans yet', tone: 'muted' },
  queued: { label: 'Queued', tone: 'muted' },
  scanning: { label: 'Scanning', tone: 'accent' },
  done: { label: 'Scanned', tone: 'good' },
  failed: { label: 'Scan failed', tone: 'danger' },
};
type Upload = { name: string; state: 'uploading' | 'done' | 'failed'; problem?: string };

/**
 * Footage tab (FLOWS §5, no Figma frame: built from the same components). The label uploads official photos and clips
 * of a show; the face service looks for opted-in fans who held a ticket or attended. Management sees counts, never who.
 */
export function FootagePage() {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const shows = useQuery({ queryKey: qk.footage.shows, queryFn: () => api.footage.shows() });
  const [picked, setPicked] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const list = shows.data ?? [];
  const showId = picked ?? list.find((s) => s.date <= today)?.showId ?? list[0]?.showId ?? null;
  const show = list.find((s) => s.showId === showId) ?? null;
  const media = useQuery({ queryKey: qk.footage.showMedia(showId ?? ''), queryFn: () => api.footage.showMedia(showId!), enabled: Boolean(showId) });
  const [uploads, setUploads] = useState<Upload[]>([]);
  const input = useRef<HTMLInputElement>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: qk.footage.all });
  const remove = useMutation({
    mutationFn: (id: string) => api.footage.removeMedia(id),
    onSuccess: () => { toast('File removed'); void refresh(); },
    onError: (e) => toast(errorText(e)),
  });

  async function upload(files: FileList | null) {
    if (!files?.length || !showId) return;
    const batch = [...files];
    setUploads(batch.map((x) => ({ name: x.name, state: 'uploading' })));
    const mark = (name: string, u: Partial<Upload>) => setUploads((all) => all.map((x) => (x.name === name ? { ...x, ...u } : x)));
    await Promise.all(batch.map(async (file) => {
      const kind = TYPES[file.type];
      if (!kind) return mark(file.name, { state: 'failed', problem: 'Use a JPEG or PNG photo, or an MP4 or MOV video' });
      try {
        const u = await api.footage.uploadUrl({ showId, kind, filename: file.name.slice(0, 200), contentType: file.type });
        const put = await fetch(u.uploadUrl, { method: 'PUT', headers: u.headers, body: file });
        if (!put.ok) throw new Error('The file did not reach storage. Try again.');
        await api.footage.completeUpload(u.mediaId);
        mark(file.name, { state: 'done' });
      } catch (e) {
        mark(file.name, { state: 'failed', problem: errorText(e) });
      }
    }));
    void refresh();
  }

  const rows = media.data ?? [];
  const matched = useMemo(() => rows.reduce((n, r) => n + r.matchedFans, 0), [rows]);
  const busy = uploads.some((u) => u.state === 'uploading');
  return (
    <Shell>
      <div className="page">
        <PageHead title="Footage" sub="Upload official photos and clips of a show. Fans who opted in and were there find themselves in the Fan app." right={<TopActions />} />
        <ScreenState loading={shows.isPending} error={shows.isError ? errorText(shows.error) : null} onRetry={() => void shows.refetch()} empty={shows.data && !list.length ? 'No shows can take media right now.' : null}>
          <div className="cols">
            <div className="col">
              <Card className="strong">
                <div className="row">
                  <h3 className="h3 grow">{show?.label ?? 'Pick a show'}</h3>
                  <Button inline disabled={!showId || busy} onClick={() => input.current?.click()}><Icon name="plus" size={14} /> Upload</Button>
                </div>
                <input ref={input} type="file" multiple accept="image/jpeg,image/png,video/mp4,video/quicktime" hidden onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
                <p className="caption">
                  {show ? `${dayMonth(show.date)} · ${rows.length} file${rows.length === 1 ? '' : 's'} · ${matched} fan match${matched === 1 ? '' : 'es'}. ` : null}
                  Faces are compared only with fans who opted in and held a ticket or attended. Faces that match nobody are never stored.
                </p>
                {uploads.length ? (
                  <div className="stack-sm">
                    {uploads.map((u) => (
                      <div key={u.name} className="row">
                        <span className="small-strong grow">{u.name}</span>
                        {u.problem ? <span className="caption">{u.problem}</span> : null}
                        <StatusBadge label={u.state === 'uploading' ? 'Uploading' : u.state === 'done' ? 'Uploaded' : 'Failed'} tone={u.state === 'done' ? 'good' : u.state === 'failed' ? 'danger' : 'accent'} />
                      </div>
                    ))}
                  </div>
                ) : null}
              </Card>
              <ScreenState loading={media.isPending && Boolean(showId)} error={media.isError ? errorText(media.error) : null} onRetry={() => void media.refetch()} empty={media.data && !rows.length ? 'No files for this show yet. Upload photos or clips to start.' : null}>
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>File</th><th>Type</th><th>Scan</th><th>Fans found</th><th aria-label="Remove" /></tr></thead>
                    <tbody>{rows.map((r) => (
                      <tr key={r.mediaId}>
                        <td className="small-strong">{r.title ?? 'Untitled'}</td>
                        <td className="caption">{r.kind === 'video' ? `Video${r.durationS ? ` · ${Math.floor(r.durationS / 60)}:${String(r.durationS % 60).padStart(2, '0')}` : ''}` : 'Photo'}</td>
                        <td><StatusBadge {...SCAN[r.scanStatus === 'none' && r.matchedFans ? 'done' : r.scanStatus]} /></td>
                        <td>{r.matchedFans}</td>
                        <td>{r.scanStatus !== 'scanning' ? (
                          <Button small inline variant="secondary" aria-label="Remove file" disabled={remove.isPending} onClick={() => { if (window.confirm(`Remove ${r.title ?? 'this file'}? Its matches and cut clips are deleted too.`)) remove.mutate(r.mediaId); }}><Icon name="trash" size={14} /></Button>
                        ) : null}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </ScreenState>
            </div>
            <div className="col">
              <Card>
                <CardHead title="Shows" />
                <div className="stack-sm">
                  {list.map((s) => (
                    <Card key={s.showId} className="clickable" selected={s.showId === showId} onClick={() => { setPicked(s.showId); setUploads([]); }}>
                      <span className="small-strong">{s.label}</span>
                      <span className="caption">{dayMonth(s.date)} · {s.media} file{s.media === 1 ? '' : 's'}</span>
                    </Card>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </ScreenState>
      </div>
    </Shell>
  );
}
