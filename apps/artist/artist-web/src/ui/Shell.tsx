import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { useApi, useAuth, useMe } from '../lib/api';
import { artistPhoto } from '@ui/photos';
import { Icon, type IconName } from './icons';
import { Brand } from './ui';

const ITEMS: { to: string; phone: string; desktop: string; icon: IconName }[] = [
  { to: '/', phone: 'Home', desktop: 'Home', icon: 'home' },
  { to: '/calendar', phone: 'Calendar', desktop: 'Calendar', icon: 'calendar' },
  { to: '/performance', phone: 'Stats', desktop: 'Performance', icon: 'trend' },
  { to: '/news', phone: 'News', desktop: 'News', icon: 'news' },
  { to: '/footage', phone: 'Footage', desktop: 'Footage', icon: 'film' },
];

/** Desktop: 232 px sidebar (Figma 49:165). Phone (< 768 px): bottom tabs. Detail pages hide the tabs. */
export function Shell({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const me = useMe();
  const api = useApi();
  const { token, signOut } = useAuth();
  const { pathname } = useLocation();
  const footage = useQuery({ queryKey: qk.footage.artistShows, queryFn: () => api.footage.artistShows(), enabled: !!token });
  const hasNewFootage = !!footage.data?.shows.some((show) => show.isNew);
  const active = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to) || (to === '/performance' && pathname.startsWith('/songs/')));

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        {ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className={`navlink ${active(item.to) ? 'active' : ''}`}>
            <Icon name={item.icon} size={18} />
            <span className="grow">{item.desktop}</span>
            {item.to === '/footage' && hasNewFootage ? <span className="nav-badge">New</span> : null}
          </NavLink>
        ))}
        <div className="spacer" />
        <div className="user-row">
          {typeof artistPhoto(me.data?.artistId) === 'string' ? <img className="avatar-sm photo" src={artistPhoto(me.data?.artistId) as string} alt="" /> : <span className="avatar-sm">{me.data?.initials ?? ''}</span>}
          <div className="t">
            <span className="caption text">{me.data?.name ?? 'Artist'}</span>
            {me.data?.manager ? <span className="micro">Manager: {me.data.manager}</span> : null}
          </div>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className="subtle"><Icon name="logout" size={16} /></button>
        </div>
      </aside>
      <main className="main">{children}</main>
      {tabs ? (
        <nav className="tabbar" aria-label="Main">
          {ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={active(item.to) ? 'active' : ''}>
              <Icon name={item.icon} />
              {item.phone}
            </NavLink>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

export function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label="Back"
      onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback))}
    >
      <Icon name="back" size={16} />
    </button>
  );
}

export function SignOutLink() {
  const { signOut } = useAuth();
  return <button type="button" className="caption show-phone" style={{ padding: '12px 0' }} onClick={signOut}>Sign out</button>;
}

export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return <NavLink to={to} className="link">{children}<Icon name="chev" size={12} /></NavLink>;
}
