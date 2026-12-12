import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';

type Tone = 'good' | 'warning' | 'danger' | 'accent' | 'muted';

export function Button({
  variant = 'primary', size, icon, className, children, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm'; icon?: IconName }) {
  const cls = ['btn', variant, size ?? '', className ?? ''].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} {...props}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
}

export function Field({
  label, value, onChange, type = 'text', multiline, maxLength, placeholder, autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password' | 'date';
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <label className="field">
      <span className="caption">{label}</span>
      {multiline
        ? <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} placeholder={placeholder} />
        : <input value={value} onChange={(e) => onChange(e.target.value)} type={type} maxLength={maxLength} placeholder={placeholder} autoComplete={autoComplete} />}
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="field">
      <span className="caption">{label}</span>
      <span className="select">
        <select value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <Icon name="chev-down" size={16} />
      </span>
    </label>
  );
}

export function Card({ children, className, onClick, selected }: { children: ReactNode; className?: string; onClick?: () => void; selected?: boolean }) {
  const cls = ['card', selected ? 'selected' : '', onClick ? 'clickable' : '', className ?? ''].filter(Boolean).join(' ');
  if (onClick) {
    return <div className={cls} role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>{children}</div>;
  }
  return <div className={cls}>{children}</div>;
}

/** Page title, subtitle and the "· Demo data" note every Scout page carries. */
export function PageHead({ title, sub, demo, left, right }: { title: string; sub?: string | null; demo?: boolean; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="page-head">
      {left}
      <div className="titles">
        <h1 className="h1">{title}</h1>
        <div className="sub">
          {sub ? <span className="caption">{sub}</span> : null}
          {demo ? <span className="micro subtle">· Demo data</span> : null}
        </div>
      </div>
      {right}
    </div>
  );
}

export function Overline({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={`overline ${className ?? ''}`}>{children}</p>;
}

export function KpiTile({ label, value, sub, tone = 'good', foot }: { label: string; value: string; sub?: string | null; tone?: Tone; foot?: string | null }) {
  return (
    <div className="kpi">
      <span className="caption">{label}</span>
      <span className="kpi-value">{value}</span>
      {sub ? <span className={`caption ${tone === 'muted' ? '' : tone}`}>{sub}</span> : null}
      {foot ? <span className="micro subtle">{foot}</span> : null}
    </div>
  );
}

export function Avatar({ initials, size = 36 }: { initials: string; size?: number }) {
  return <span className="avatar" style={{ width: size, height: size, borderRadius: size / 2, fontSize: size >= 44 ? 15 : 12 }}>{initials}</span>;
}

export function ScoreBox({ score, big, muted }: { score: string; big?: boolean; muted?: boolean }) {
  return <span className={`score ${big ? 'big' : ''} ${muted ? 'muted' : ''}`}>{score}</span>;
}

export function Tag({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`tag tone-${tone}`}>{label}</span>;
}

export function AiTag() {
  return <span className="ai-tag">AI</span>;
}

export function ProgressBar({ value }: { value: number }) {
  return <div className="bar"><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export function Chip({ label, on, onClick, onRemove, icon }: { label: string; on?: boolean; onClick?: () => void; onRemove?: () => void; icon?: IconName }) {
  return (
    <span className={`chip ${on ? 'on' : ''}`}>
      <button type="button" onClick={onClick} className="chip-main">
        {icon ? <Icon name={icon} size={12} /> : null}
        {label}
      </button>
      {onRemove ? <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="chip-x"><Icon name="close" size={12} /></button> : null}
    </span>
  );
}

export function Legend({ items }: { items: { label: string; compare?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((i) => <span key={i.label}><i className={i.compare ? 'compare' : ''} />{i.label}</span>)}
    </div>
  );
}

/** 90-day line: the artist in lime, the median tracked artist in grey. */
export function LineChart({ you, compare, ticks }: { you: number[]; compare?: number[]; ticks: string[] }) {
  const w = 600;
  const h = 130;
  const values = [...you, ...(compare ?? [])];
  const max = Math.max(...values, 1);
  const min = Math.min(...values, max);
  const len = Math.max(you.length, compare?.length ?? 0);
  const step = len > 1 ? w / (len - 1) : 0;
  const y = (v: number) => 6 + (1 - (v - min) / (max - min || 1)) * (h - 12);
  const path = (s: number[]) => s.map((v, i) => `${i ? 'L' : 'M'}${i * step} ${y(v)}`).join(' ');
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Chart">
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={0} x2={w} y1={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} y2={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {compare && compare.length > 1 ? <path d={path(compare)} stroke="var(--compare)" strokeWidth={2} fill="none" vectorEffect="non-scaling-stroke" /> : null}
        <path d={path(you)} stroke="var(--accent)" strokeWidth={3} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="chart-ticks">{ticks.map((t) => <span key={t} className="micro subtle">{t}</span>)}</div>
    </div>
  );
}

export function ScreenState({
  loading, error, onRetry, empty, children,
}: {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: ReactNode;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="stack" aria-busy="true">
        <div className="skeleton" style={{ height: 28 }} />
        <div className="skeleton" style={{ height: 120 }} />
        <div className="skeleton" style={{ height: 88 }} />
      </div>
    );
  }
  if (error) {
    return (
      <Card>
        <h3 className="h3">Could not load this page</h3>
        <p className="caption">{error}</p>
        {onRetry ? <Button className="inline" onClick={onRetry}>Try again</Button> : null}
      </Card>
    );
  }
  if (empty) return <>{empty}</>;
  return <>{children}</>;
}

export function EmptyCard({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card empty">
      <h3 className="h3">{title}</h3>
      <p className="caption">{body}</p>
      {action}
    </div>
  );
}

/** Centred dialog on desktop, bottom sheet on phones. */
export function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEscape(onClose);
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

/** Right-hand panel on desktop (Figma 35:1156, 35:409), bottom sheet on phones. */
export function Drawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEscape(onClose);
  return (
    <div className="overlay drawer-overlay" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>{children}</aside>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="icon-btn ghost" aria-label="Close" onClick={onClick}><Icon name="close" size={16} /></button>;
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
}

export function useIsPhone(): boolean {
  const query = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

export function copyText(text: string): void {
  void navigator.clipboard?.writeText(text).catch(() => undefined);
}
