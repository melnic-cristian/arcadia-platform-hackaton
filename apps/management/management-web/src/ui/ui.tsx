import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import mascot from '../assets/disco-mascot.svg';
import { Icon } from './icons';

export type Tone = 'good' | 'warning' | 'danger' | 'accent' | 'muted';

export function Button({ variant = 'primary', inline, small, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; inline?: boolean; small?: boolean }) {
  const cls = ['btn', variant !== 'primary' ? variant : '', inline ? 'inline' : '', small ? 'small' : '', className ?? ''].filter(Boolean).join(' ');
  return <button type="button" className={cls} {...props} />;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span className="caption">{label}</span>{children}</label>;
}

export function TextField({ label, value, onChange, type = 'text', multiline, maxLength, placeholder, autoComplete, readOnly }: {
  label: string; value: string; onChange?: (v: string) => void; type?: string; multiline?: boolean; maxLength?: number; placeholder?: string; autoComplete?: string; readOnly?: boolean;
}) {
  return (
    <Field label={label}>
      {multiline
        ? <textarea value={value} onChange={(e) => onChange?.(e.target.value)} maxLength={maxLength} placeholder={placeholder} readOnly={readOnly} />
        : <input value={value} onChange={(e) => onChange?.(e.target.value)} type={type} maxLength={maxLength} placeholder={placeholder} autoComplete={autoComplete} readOnly={readOnly} />}
    </Field>
  );
}

export function Card({ children, className, onClick, selected }: { children: ReactNode; className?: string; onClick?: () => void; selected?: boolean }) {
  const cls = ['card', onClick ? 'clickable' : '', selected ? 'selected' : '', className ?? ''].filter(Boolean).join(' ');
  if (onClick) return <div className={cls} role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>{children}</div>;
  return <div className={cls}>{children}</div>;
}

export function PageHead({ title, sub, demo, left, right }: { title: string; sub?: ReactNode; demo?: boolean; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="page-head">
      {left}
      <div className="titles">
        <h1 className="h1">{title}</h1>
        {sub || demo ? (
          <div className="sub">
            {sub ? <span className="small" style={{ color: 'var(--muted)' }}>{sub}</span> : null}
            {demo ? <span className="caption subtle">· Demo data</span> : null}
          </div>
        ) : null}
      </div>
      {right}
    </div>
  );
}

export function CardHead({ title, right, display }: { title: string; right?: ReactNode; display?: boolean }) {
  return <div className="card-head">{display ? <h3 className="h3">{title}</h3> : <span className="overline">{title}</span>}{right}</div>;
}

export function Overline({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <div className="row"><p className="overline grow">{children}</p>{right}</div>;
}

export function KpiTile({ label, value, sub, tone, note, className }: { label: string; value: string; sub?: string | null; tone?: string; note?: string | null; className?: string }) {
  return (
    <div className={`kpi ${className ?? ''}`}>
      <span className="caption">{label}</span>
      <span className="kpi-value">{value}</span>
      {sub ? <span className={`caption ${tone ?? ''}`}>{sub}{note ? <span className="hide-phone"> {note}</span> : null}</span> : null}
    </div>
  );
}

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`badge tone-${tone}`}>{label}</span>;
}

export function Tag({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`tag tone-${tone}`}>{label}</span>;
}

export function ProgressBar({ value, tone = 'accent', thick }: { value: number | null | undefined; tone?: 'accent' | 'warning' | 'danger' | 'good'; thick?: boolean }) {
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return <div className={`bar ${tone === 'accent' ? '' : tone} ${thick ? 'thick' : ''}`}><span style={{ width: `${pct}%` }} /></div>;
}

export function ShareRow({ label, pct, value, tone }: { label: string; pct: number; value?: string; tone?: 'accent' | 'warning' | 'danger' | 'good' }) {
  return (
    <div className="share-row">
      <div className="stat-row"><span className="small" style={{ fontWeight: 500 }}>{label}</span><span className="caption">{value ?? `${Math.round(pct)}%`}</span></div>
      <ProgressBar value={pct} tone={tone} />
    </div>
  );
}

export function Check({ on }: { on: boolean }) {
  return <span className={`check ${on ? 'on' : ''}`}>{on ? <Icon name="check" size={13} /> : null}</span>;
}

export function CheckRow({ on, onChange, label, disabled }: { on: boolean; onChange?: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} disabled={disabled} className={`check-row ${on ? '' : 'off'}`} onClick={() => onChange?.(!on)}>
      <Check on={on} /><span className="grow">{label}</span>
    </button>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />;
}

export function Skeleton({ height = 80, rows = 1 }: { height?: number; rows?: number }) {
  return <>{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" style={{ height }} />)}</>;
}

/** Loading, error and empty states (CLAUDE.md: nothing blank on stage). */
export function ScreenState({ loading, error, empty, onRetry, children }: { loading?: boolean; error?: string | null; empty?: string | null; onRetry?: () => void; children: ReactNode }) {
  if (loading) return <div className="stack"><Skeleton height={102} /><Skeleton height={240} /><Skeleton height={72} rows={2} /></div>;
  if (error) {
    return (
      <div className="card empty">
        <p className="h3">Could not load this</p>
        <p className="small" style={{ color: 'var(--muted)' }}>{error}</p>
        {onRetry ? <Button inline variant="secondary" onClick={onRetry}>Try again</Button> : null}
      </div>
    );
  }
  if (empty) return <div className="card empty"><p className="small" style={{ color: 'var(--muted)' }}>{empty}</p></div>;
  return <>{children}</>;
}

export function Mascot({ size = 16 }: { size?: number }) {
  return <img src={mascot} alt="" width={size} height={Math.round(size * 51 / 48)} style={{ display: 'block', flex: 'none' }} />;
}

export function AiLine({ children }: { children: ReactNode }) {
  return <p className="ai-sum"><Icon name="spark" size={12} /><span>{children}</span></p>;
}

export function Modal({ title, onClose, children, small }: { title: string; onClose: () => void; children: ReactNode; small?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className={`modal ${small ? 'small' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row"><h2 className="h2 grow">{title}</h2><button type="button" aria-label="Close" className="icon-btn" onClick={onClose}><Icon name="close" size={16} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; compare?: boolean }[] }) {
  return <div className="legend">{items.map((i) => <span key={i.label}><i className={i.compare ? 'compare' : ''} />{i.label}</span>)}</div>;
}

export function Footnote({ children }: { children: ReactNode }) {
  return <p className="caption subtle" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name="ticket" size={14} />{children}</p>;
}
