import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { changeTone } from '@shared/copy';

type Tone = 'good' | 'warning' | 'danger' | 'accent' | 'muted';

export function Button({ variant = 'primary', inline, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary'; inline?: boolean }) {
  const cls = ['btn', variant === 'secondary' ? 'secondary' : '', inline ? 'inline' : '', className ?? ''].filter(Boolean).join(' ');
  return <button type="button" className={cls} {...props} />;
}

export function Field({
  label, value, onChange, type = 'text', readOnly, multiline, maxLength, placeholder, autoComplete,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: 'text' | 'email' | 'password';
  readOnly?: boolean;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <label className="field">
      <span className="caption">{label}</span>
      {multiline
        ? <textarea value={value} onChange={(e) => onChange?.(e.target.value)} readOnly={readOnly} maxLength={maxLength} placeholder={placeholder} />
        : <input value={value} onChange={(e) => onChange?.(e.target.value)} type={type} readOnly={readOnly} maxLength={maxLength} placeholder={placeholder} autoComplete={autoComplete} />}
    </label>
  );
}

export function Card({ children, strong, big, selected, onClick, className }: { children: ReactNode; strong?: boolean; big?: boolean; selected?: boolean; onClick?: () => void; className?: string }) {
  const cls = ['card', strong ? 'strong' : '', big ? 'big' : '', selected ? 'selected' : '', onClick ? 'clickable' : '', className ?? ''].filter(Boolean).join(' ');
  if (onClick) {
    return (
      <div className={cls} role="link" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>
        {children}
      </div>
    );
  }
  return <div className={cls}>{children}</div>;
}

export function PageHead({ title, sub, demo, left, right }: { title: string; sub?: string | null; demo?: boolean; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="page-head">
      {left}
      <div className="titles">
        <h1 className="h1">{title}</h1>
        {sub || demo ? (
          <div className="sub">
            {sub ? <span className="caption">{sub}</span> : null}
            {demo ? <span className="caption subtle">{sub ? '· ' : ''}Demo data</span> : null}
          </div>
        ) : null}
      </div>
      {right}
    </div>
  );
}

export function CardHead({ title, right, display }: { title: string; right?: ReactNode; display?: boolean }) {
  return (
    <div className="card-head">
      {display ? <h3 className="h3">{title}</h3> : <span className="overline">{title}</span>}
      {right}
    </div>
  );
}

export function Overline({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={`overline ${className ?? ''}`}>{children}</p>;
}

export function KpiTile({ label, value, change, sub }: { label: string; value: string; change: string | null; sub?: string | null }) {
  const tone = changeTone(change);
  return (
    <div className="kpi">
      <span className="caption">{label}</span>
      <span className="kpi-value">{value}</span>
      {change ? <span className={`caption ${tone === 'muted' ? '' : tone}`}>{change}</span> : null}
      {sub ? <span className={change ? 'micro' : 'caption good'}>{sub}</span> : null}
    </div>
  );
}

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`badge tone-${tone}`}>{label}</span>;
}

export function Tag({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`tag tone-${tone}`}>{label}</span>;
}

export function ProgressBar({ value, tone = 'accent' }: { value: number | null | undefined; tone?: 'accent' | 'warning' }) {
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return <div className={`bar ${tone === 'warning' ? 'warning' : ''}`}><span style={{ width: `${pct}%` }} /></div>;
}

export function ShareRow({ label, pct, value }: { label: string; pct: number; value?: string }) {
  return (
    <div className="share-row">
      <div className="stat-row"><span className="small-strong" style={{ fontWeight: 500 }}>{label}</span><span className="caption">{value ?? `${Math.round(pct)}%`}</span></div>
      <ProgressBar value={pct} />
    </div>
  );
}

export function AiTag() {
  return <span className="ai-tag">AI</span>;
}

export function Legend({ you, compare }: { you: string; compare?: string | null }) {
  return (
    <div className="legend">
      <span><i />{you}</span>
      {compare ? <span><i className="compare" />{compare}</span> : null}
    </div>
  );
}

export function LineChart({ you, compare, labels }: { you: number[]; compare?: (number | null)[]; labels: string[] }) {
  const w = 600;
  const h = 130;
  const values = [...you, ...(compare ?? []).filter((n): n is number => n != null)];
  const max = Math.max(...values, 1);
  const step = you.length > 1 ? w / (you.length - 1) : 0;
  const y = (v: number) => 4 + (1 - v / max) * (h - 8);
  const path = (series: (number | null)[]) => series
    .map((v, i) => (v == null ? '' : `${i > 0 && series[i - 1] != null ? 'L' : 'M'}${i * step} ${y(v)}`))
    .join(' ');
  const ticks = labels.length <= 4
    ? labels.map((l, i) => ({ l, i }))
    : [0, Math.round((labels.length - 1) / 3), Math.round(((labels.length - 1) * 2) / 3), labels.length - 1].map((i) => ({ l: labels[i], i }));
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Chart">
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={0} x2={w} y1={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} y2={(h / 3) * i + (i === 3 ? -0.5 : 0.5)} stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {compare ? <path d={path(compare)} stroke="var(--compare)" strokeWidth={2} fill="none" vectorEffect="non-scaling-stroke" /> : null}
        <path d={path(you)} stroke="var(--accent)" strokeWidth={3} fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="chart-ticks">{ticks.map((t) => <span key={`${t.i}-${t.l}`} className="micro subtle">{t.l}</span>)}</div>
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
        {onRetry ? <Button onClick={onRetry}>Try again</Button> : null}
      </Card>
    );
  }
  if (empty) return <>{empty}</>;
  return <>{children}</>;
}

export function EmptyCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="card empty">
      <h3 className="h3">{title}</h3>
      <p className="caption">{body}</p>
    </div>
  );
}

export function Brand() {
  return (
    <div className="brand-block">
      <div className="brand">Arcadia Sound</div>
      <div className="h3">Artist</div>
    </div>
  );
}

export function Steps({ step }: { step: number }) {
  return <div className="steps">{[0, 1, 2, 3].map((i) => <span key={i} className={i < step ? 'on' : ''} />)}</div>;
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
