import { useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@client';
import { SCOUT_URL } from '../config';
import { useApi, useAuth, useMe } from '../lib/api';
import { initials } from '../lib/format';
import { Icon, type IconName } from './icons';

type Item = { to: string; label: string; icon: IconName; badge?: 'events' | 'news'; external?: boolean };
const ITEMS: Item[] = [
  { to: '/', label: 'Overview', icon: 'home' },
  { to: '/events', label: 'Events', icon: 'ticket', badge: 'events' },
  { to: '/fans', label: 'Fans & loyalty', icon: 'star' },
  { to: '/news', label: 'News', icon: 'news', badge: 'news' },
  { to: '/campaigns', label: 'Campaigns', icon: 'send' },
  { to: '/roster', label: 'Roster', icon: 'users' },
  { to: '/footage', label: 'Footage', icon: 'play' },
];
const PHONE: Item[] = [ITEMS[0]!, ITEMS[1]!, ITEMS[2]!, ITEMS[3]!];

function useBadges() {
  const api = useApi();
  const { token } = useAuth();
  const alerts = useQuery({ queryKey: qk.management.alerts(), queryFn: () => api.m.alerts(), enabled: !!token, staleTime: 30_000 });
  return useMemo(() => ({
    events: alerts.data?.filter((a) => a.rule === 'pace_below').length ?? 0,
    news: alerts.data?.filter((a) => a.rule === 'news_flag').length ?? 0,
  }), [alerts.data]);
}

const isActive = (pathname: string, to: string) => (to === '/' ? pathname === '/' || pathname.startsWith('/songs') : pathname.startsWith(to));

/** Desktop: 224 px sidebar (Figma 12:162). Phone (< 768 px): bottom tabs Overview, Events, Fans, News, More (15:2938). */
export function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  const badges = useBadges();
  const [more, setMore] = useState(false);
  const name = me.data?.displayName ?? 'Manager';

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-block"><span className="brand">Arcadia Sound</span><span className="h3">Management</span></div>
        {ITEMS.map((item) => <NavItem key={item.to} item={item} active={isActive(pathname, item.to)} count={item.badge ? badges[item.badge] : 0} />)}
        <ScoutLink />
        <div className="spacer" />
        <div className="user-row">
          <span className="avatar-sm">{initials(name)}</span>
          <div className="t"><span className="caption text">{name}</span><span className="micro">Label manager</span></div>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className="subtle"><Icon name="logout" size={16} /></button>
        </div>
      </aside>
      <main className="main">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {PHONE.map((item) => (
          <NavLink key={item.to} to={item.to} className={isActive(pathname, item.to) ? 'active' : ''}><Icon name={item.icon} />{item.label === 'Fans & loyalty' ? 'Fans' : item.label}</NavLink>
        ))}
        <a href="#more" className={['/campaigns', '/roster'].some((p) => pathname.startsWith(p)) ? 'active' : ''} onClick={(e) => { e.preventDefault(); setMore(true); }}><Icon name="more" />More</a>
      </nav>
      {more ? <MoreSheet onClose={() => setMore(false)} onSignOut={signOut} /> : null}
    </div>
  );
}

function NavItem({ item, active, count }: { item: Item; active: boolean; count: number }) {
  return (
    <NavLink to={item.to} className={`navlink ${active ? 'active' : ''}`}>
      <Icon name={item.icon} size={18} />
      <span className="grow">{item.label}</span>
      {count > 0 ? <span className="nav-count">{count}</span> : null}
    </NavLink>
  );
}

/** Talent pipeline lives in the Scout app: a link out when its URL is configured, "Soon" otherwise. */
function ScoutLink() {
  if (!SCOUT_URL) return <span className="navlink disabled" title="The Talent scout app is not deployed yet"><Icon name="scout" size={18} /><span className="grow">Talent pipeline</span><span className="soon">SOON</span></span>;
  return <a className="navlink" href={SCOUT_URL} target="_blank" rel="noreferrer"><Icon name="scout" size={18} /><span className="grow">Talent pipeline</span><Icon name="external" size={14} /></a>;
}

function MoreSheet({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const navigate = useNavigate();
  const go = (to: string) => { onClose(); navigate(to); };
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="More" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        <button type="button" className="sheet-row" onClick={() => go('/campaigns')}><Icon name="send" /><span className="grow small-strong">Campaigns</span><Icon name="chev" size={16} /></button>
        <button type="button" className="sheet-row" onClick={() => go('/campaigns/templates')}><Icon name="template" /><span className="grow small-strong">Action templates</span><Icon name="chev" size={16} /></button>
        <button type="button" className="sheet-row" onClick={() => go('/roster')}><Icon name="users" /><span className="grow small-strong">Roster</span><Icon name="chev" size={16} /></button>
        {SCOUT_URL ? <a className="sheet-row" href={SCOUT_URL} target="_blank" rel="noreferrer"><Icon name="scout" /><span className="grow small-strong">Talent pipeline</span><Icon name="external" size={16} /></a> : null}
        <button type="button" className="sheet-row" onClick={() => { onClose(); onSignOut(); }}><Icon name="logout" /><span className="grow small-strong danger">Sign out</span></button>
      </div>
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
