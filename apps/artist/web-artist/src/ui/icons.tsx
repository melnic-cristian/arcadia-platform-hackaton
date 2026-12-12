export type IconName =
  | 'home' | 'calendar' | 'trend' | 'news' | 'film' | 'back' | 'check' | 'play' | 'prev' | 'next' | 'chev'
  | 'mic' | 'door' | 'clock' | 'logout' | 'music' | 'spark' | 'globe' | 'external' | 'download' | 'copy'
  | 'shield' | 'phone' | 'warning' | 'bed' | 'van' | 'user';

const PATHS: Record<Exclude<IconName, 'play' | 'spark'>, string> = {
  home: 'M4 11 L12 4 L20 11 V20 H15 V14 H9 V20 H4 Z',
  calendar: 'M5 6 H19 V20 H5 Z M5 10 H19 M8 4 V7 M16 4 V7',
  trend: 'M4 16 L10 10 L13 13 L20 6 M15 6 H20 V11',
  news: 'M6 5 H16 L19 8 V19 H6 Z M9 12 H16 M9 16 H14',
  film: 'M4 5 H20 V19 H4 Z M8 5 V19 M16 5 V19 M4 9 H8 M4 15 H8 M16 9 H20 M16 15 H20',
  back: 'M14 6 L8 12 L14 18',
  prev: 'M14 6 L8 12 L14 18',
  next: 'M10 6 L16 12 L10 18',
  chev: 'M10 7 L15 12 L10 17',
  check: 'M5 12 L10 17 L19 7',
  mic: 'M12 4 A3 3 0 0 1 15 7 V12 A3 3 0 0 1 9 12 V7 A3 3 0 0 1 12 4 Z M6 11 A6 6 0 0 0 18 11 M12 17 V20',
  door: 'M6 20 V5 H16 V20 M4 20 H20 M13 12 H13.5',
  clock: 'M12 4 A8 8 0 1 1 11.99 4 Z M12 8 V12 L15 14',
  logout: 'M10 5 H5 V19 H10 M14 8 L18 12 L14 16 M18 12 H9',
  music: 'M9 17 V6 L19 4 V15 M9 17 A2.5 2.5 0 1 1 8.99 17 Z M19 15 A2.5 2.5 0 1 1 18.99 15 Z',
  globe: 'M12 4 A8 8 0 1 1 11.99 4 Z M4 12 H20 M12 4 C9 7 9 17 12 20 C15 17 15 7 12 4',
  external: 'M14 5 H19 V10 M19 5 L11 13 M17 14 V19 H5 V7 H10',
  download: 'M12 4 V15 M7 10 L12 15 L17 10 M5 19 H19',
  copy: 'M9 9 H19 V19 H9 Z M5 15 V5 H15',
  shield: 'M12 4 L19 7 V12 C19 16 16 19 12 20 C8 19 5 16 5 12 V7 Z',
  phone: 'M6 4 H9 L11 9 L8.5 10.5 C9.5 12.5 11.5 14.5 13.5 15.5 L15 13 L20 15 V18 C20 19 19 20 18 20 C10.5 19.5 4.5 13.5 4 6 C4 5 5 4 6 4 Z',
  warning: 'M12 4 L21 19 H3 Z M12 10 V14 M12 16.5 V17',
  bed: 'M3 18 V7 M3 14 H21 V18 M3 11 H10 V14 M10 11 H18 A3 3 0 0 1 21 14',
  van: 'M3 7 H14 V16 H3 Z M14 10 H18 L21 13 V16 H14 M7 18 A1.5 1.5 0 1 1 6.99 18 Z M17 18 A1.5 1.5 0 1 1 16.99 18 Z',
  user: 'M12 5 A3.5 3.5 0 1 1 11.99 5 Z M5 20 C5 16 8 14 12 14 C16 14 19 16 19 20',
};

export function Icon({ name, size = 20, color = 'currentColor' }: { name: IconName; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      {name === 'play' ? <path d="M9 7 L17 12 L9 17 Z" fill={color} /> : null}
      {name === 'spark' ? <path d="M12 3 L13.8 10.2 L21 12 L13.8 13.8 L12 21 L10.2 13.8 L3 12 L10.2 10.2 Z" fill={color} /> : null}
      {name !== 'play' && name !== 'spark'
        ? <path d={PATHS[name]} stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : null}
    </svg>
  );
}

export function dayPlanIcon(title: string): IconName {
  const t = title.toLowerCase();
  if (t.includes('soundcheck') || t.includes('your set')) return 'mic';
  if (t.includes('door')) return 'door';
  if (t.includes('hotel') || t.includes('check-in')) return 'bed';
  if (t.includes('leave') || t.includes('travel') || t.includes('van')) return 'van';
  if (t.includes('support')) return 'clock';
  return 'clock';
}
