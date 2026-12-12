import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@client';
import { errorText, useApi, useToast } from '../lib/api';
import { Button, CheckRow, Field, Modal, TextField } from '../ui/ui';
import { Icon } from '../ui/icons';

type TT = { label: string; capacity: string; price: string };

/**
 * Add event (no frame; built from components, workstream §3): artist, title, venue, city, date, doors, set time,
 * capacity, ticket types, On sale / Draft, "Tell followers in the Fan app".
 */
export function AddEventModal({ artistId: fixedArtist, onClose }: { artistId?: string; onClose: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const opts = useQuery({ queryKey: qk.management.filters, queryFn: () => api.m.filters(), staleTime: 60_000 });
  const today = opts.data?.now.slice(0, 10) ?? '';
  const [artistId, setArtistId] = useState(fixedArtist ?? '');
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const [doors, setDoors] = useState('20:00');
  const [setTime, setSetTime] = useState('21:00');
  const [capacity, setCapacity] = useState('');
  const [types, setTypes] = useState<TT[]>([{ label: 'General admission', capacity: '', price: '' }]);
  const [onSale, setOnSale] = useState(true);
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const typeTotal = useMemo(() => types.reduce((s, t) => s + (Number(t.capacity) || 0), 0), [types]);
  const problem = !artistId ? 'Choose an artist.' : !venue.trim() || !city.trim() ? 'Add the venue and city.' : !date ? 'Choose the date.' : today && date < today ? 'The date is in the past.'
    : !(Number(capacity) > 0) ? 'Add the capacity.' : types.some((t) => !t.label.trim() || !(Number(t.capacity) > 0) || t.price === '' || Number(t.price) < 0) ? 'Every ticket type needs a name, capacity and price.'
      : typeTotal > Number(capacity) ? `Ticket types add up to ${typeTotal}, more than the capacity.` : null;

  const save = useMutation({
    mutationFn: () => api.m.createEvent({
      artistId, title: title.trim(), venue: venue.trim(), city: city.trim(), date, doors, setTime, capacity: Number(capacity),
      ticketTypes: types.map((t) => ({ label: t.label.trim(), capacity: Number(t.capacity), priceLei: Math.round(Number(t.price)) })),
      saleStatus: onSale ? 'on_sale' : 'draft', notifyFollowers: onSale && notify,
    }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.management.all });
      toast(onSale ? 'Show added and on sale in the Fan app.' : 'Show saved as a draft.');
      onClose();
      if (r.eventId) navigate(`/events/${r.eventId}`);
    },
    onError: (e) => setError(errorText(e)),
  });
  const setType = (i: number, patch: Partial<TT>) => setTypes((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  return (
    <Modal title="Add event" onClose={onClose}>
      <Field label="Artist">
        <select value={artistId} onChange={(e) => setArtistId(e.target.value)} disabled={!!fixedArtist}>
          <option value="">Choose an artist</option>
          {opts.data?.artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <TextField label="Title (optional)" value={title} onChange={setTitle} maxLength={120} placeholder="Spring show" />
      <div className="grid2">
        <TextField label="Venue" value={venue} onChange={setVenue} maxLength={120} />
        <TextField label="City" value={city} onChange={setCity} maxLength={80} />
      </div>
      <div className="grid3">
        <Field label="Date"><input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Doors"><input type="time" value={doors} onChange={(e) => setDoors(e.target.value)} /></Field>
        <Field label="Set time"><input type="time" value={setTime} onChange={(e) => setSetTime(e.target.value)} /></Field>
      </div>
      <TextField label="Capacity" value={capacity} onChange={(v) => setCapacity(v.replace(/\D/g, ''))} placeholder="2400" />
      <div className="stack-sm">
        <span className="caption">Ticket types</span>
        {types.map((t, i) => (
          <div key={i} className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow"><TextField label={i === 0 ? 'Name' : ''} value={t.label} onChange={(v) => setType(i, { label: v })} maxLength={80} /></div>
            <div style={{ width: 110 }}><TextField label={i === 0 ? 'Capacity' : ''} value={t.capacity} onChange={(v) => setType(i, { capacity: v.replace(/\D/g, '') })} /></div>
            <div style={{ width: 110 }}><TextField label={i === 0 ? 'Price (lei)' : ''} value={t.price} onChange={(v) => setType(i, { price: v.replace(/\D/g, '') })} /></div>
            {types.length > 1 ? <button type="button" className="icon-btn" aria-label={`Remove ${t.label || 'ticket type'}`} onClick={() => setTypes((ts) => ts.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button> : null}
          </div>
        ))}
        {types.length < 6 ? <button type="button" className="link" onClick={() => setTypes((ts) => [...ts, { label: '', capacity: '', price: '' }])}><Icon name="plus" size={12} />Add ticket type</button> : null}
        <span className="micro">{typeTotal} of {Number(capacity) || 0} places in ticket types.</span>
      </div>
      <div className="tabs">
        <button type="button" className={`tab ${onSale ? 'on' : ''}`} onClick={() => setOnSale(true)}>On sale</button>
        <button type="button" className={`tab ${!onSale ? 'on' : ''}`} onClick={() => setOnSale(false)}>Draft</button>
      </div>
      {onSale ? <CheckRow on={notify} onChange={setNotify} label="Tell followers in the Fan app" /> : <p className="micro">Drafts are not in the Fan app until they go on sale.</p>}
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="row">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={!!problem || save.isPending} onClick={() => { setError(null); save.mutate(); }} title={problem ?? undefined}>{save.isPending ? 'Saving…' : onSale ? 'Put on sale' : 'Save draft'}</Button>
      </div>
      {problem ? <p className="micro">{problem}</p> : null}
    </Modal>
  );
}
