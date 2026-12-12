import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { USER_NAME, USER_ROLE } from '@shared/copy';
import { useApi, useAuth, useMe } from '../lib/api';
import { Icon, type IconName } from './icons';

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Discover', icon: 'compass' },
  { to: '/watchlist', label: 'Watchlist', icon: 'eye' },
  { to: '/compare', label: 'Compare', icon: 'columns' },
  { to: '/pipeline', label: 'Pipeline', icon: 'kanban' },
  { to: '/signed', label: 'Signed', icon: 'check' },
];

const PHONE_ORDER = ['/', '/watchlist', '/pipeline', '/compare', '/signed'];

function initialsOf(name: string): string {
  return name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
}

/** Desktop: 232 px sidebar (Figma 34:165). Phone (< 768 px): bottom tabs (37:1148). */
export function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  const api = useApi();
  const { token, signOut } = useAuth();
  const { pathname } = useLocation();
  const watch = useQuery({ queryKey: qk.scout.watchlist('30d'), queryFn: () => api.scout.watchlist('30d'), enabled: !!token });
  const openSpikes = watch.data?.spikes.filter((s) => !s.loggedAt).length ?? 0;
  const active = (to: string) => (to === '/' ? pathname === '/' || pathname.startsWith('/artists/') : pathname.startsWith(to));
  const name = me.data?.displayName ?? USER_NAME;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand">Arcadia Sound</div>
          <div className="h3">Talent scout</div>
        </div>
        {ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className={`navlink ${active(item.to) ? 'active' : ''}`}>
            <Icon name={item.icon} size={18} />
            <span className="grow">{item.label}</span>
            {item.to === '/watchlist' && openSpikes ? <span className="nav-count">{openSpikes}</span> : null}
          </NavLink>
        ))}
        <div className="spacer" />
        <div className="user-row">
          <span className="avatar sm">{initialsOf(name)}</span>
          <div className="t">
            <span className="caption text">{name}</span>
            <span className="micro">{USER_ROLE}</span>
          </div>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className="subtle"><Icon name="logout" size={16} /></button>
        </div>
      </aside>
      <main className="main">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {PHONE_ORDER.map((to) => ITEMS.find((i) => i.to === to)!).map((item) => (
          <NavLink key={item.to} to={item.to} className={active(item.to) ? 'active' : ''}>
            <span className="tab-icon">
              <Icon name={item.icon} />
              {item.to === '/watchlist' && openSpikes ? <i className="dot" /> : null}
            </span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="icon-btn" aria-label="Back" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback))}>
      <Icon name="back" size={16} />
    </button>
  );
}

export function SignOutLink() {
  const { signOut } = useAuth();
  return <button type="button" className="caption show-phone" style={{ padding: '12px 0' }} onClick={signOut}>Sign out</button>;
}
