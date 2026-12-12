export type IconName =
  | 'home' | 'calendar' | 'ticket' | 'star' | 'news' | 'send' | 'users' | 'scout' | 'search' | 'filter' | 'close'
  | 'chev' | 'down' | 'back' | 'prev' | 'next' | 'warning' | 'check' | 'spark' | 'globe' | 'clock' | 'plus' | 'logout'
  | 'more' | 'external' | 'refresh' | 'user' | 'bell' | 'eye' | 'trash' | 'music' | 'play' | 'chart' | 'template';

const PATHS: Record<Exclude<IconName, 'spark' | 'play'>, string> = {
  home: 'M4 11 L12 4 L20 11 V20 H15 V14 H9 V20 H4 Z',
  calendar: 'M5 6 H19 V20 H5 Z M5 10 H19 M8 4 V7 M16 4 V7',
  ticket: 'M4 7 H20 V10 A2 2 0 0 0 20 14 V17 H4 V14 A2 2 0 0 0 4 10 Z M9 7 V17',
  star: 'M12 4 L14.4 9 L20 9.7 L15.9 13.5 L17 19 L12 16.3 L7 19 L8.1 13.5 L4 9.7 L9.6 9 Z',
  news: 'M5 5 H17 V19 H7 A2 2 0 0 1 5 17 Z M17 9 H20 V17 A2 2 0 0 1 18 19 M8 9 H14 M8 13 H14',
  send: 'M20 4 L10 14 M20 4 L14 20 L10 14 L4 10 Z',
  users: 'M9 11 A3 3 0 1 0 8.99 11 Z M3 19 C3 15.5 5.5 14 9 14 C12.5 14 15 15.5 15 19 M16 5.5 A3 3 0 0 1 16 11.5 M17 14 C19.5 14.5 21 16 21 19',
  scout: 'M11 5 A6 6 0 1 1 10.99 5 Z M15.5 15.5 L20 20 M11 8.5 A2 2 0 1 1 10.99 8.5 Z M8 15 C8.5 13.5 9.5 13 11 13 C12.5 13 13.5 13.5 14 15',
  search: 'M11 5 A6 6 0 1 1 10.99 5 Z M15.5 15.5 L20 20',
  filter: 'M4 5 H20 L14 12 V19 L10 17 V12 Z',
  close: 'M6 6 L18 18 M18 6 L6 18',
  chev: 'M10 7 L15 12 L10 17',
  down: 'M7 10 L12 15 L17 10',
  back: 'M14 6 L8 12 L14 18',
  prev: 'M14 6 L8 12 L14 18',
  next: 'M10 6 L16 12 L10 18',
  warning: 'M12 4 L21 19 H3 Z M12 10 V14 M12 16.5 V17',
  check: 'M5 12 L10 17 L19 7',
  globe: 'M12 4 A8 8 0 1 1 11.99 4 Z M4 12 H20 M12 4 C9 7 9 17 12 20 C15 17 15 7 12 4',
  clock: 'M12 4 A8 8 0 1 1 11.99 4 Z M12 8 V12 L15 14',
  plus: 'M12 5 V19 M5 12 H19',
  logout: 'M10 5 H5 V19 H10 M14 8 L18 12 L14 16 M18 12 H9',
  more: 'M4 7 H20 M4 12 H20 M4 17 H20',
  external: 'M14 5 H19 V10 M19 5 L11 13 M17 14 V19 H5 V7 H10',
  refresh: 'M19 8 A7.5 7.5 0 1 0 19.5 13 M19 4 V8 H15',
  user: 'M12 5 A3.5 3.5 0 1 1 11.99 5 Z M5 20 C5 16 8 14 12 14 C16 14 19 16 19 20',
  bell: 'M6 16 V11 A6 6 0 0 1 18 11 V16 L19.5 18 H4.5 Z M10 20.5 H14',
  eye: 'M3 12 C5.5 7.5 8.5 6 12 6 C15.5 6 18.5 7.5 21 12 C18.5 16.5 15.5 18 12 18 C8.5 18 5.5 16.5 3 12 Z M12 9.5 A2.5 2.5 0 1 1 11.99 9.5 Z',
  trash: 'M5 7 H19 M9 7 V5 H15 V7 M7 7 L8 20 H16 L17 7',
  music: 'M9 17 V6 L19 4 V15 M9 17 A2.5 2.5 0 1 1 8.99 17 Z M19 15 A2.5 2.5 0 1 1 18.99 15 Z',
  chart: 'M5 19 V5 M5 19 H19 M9 15 V11 M13 15 V8 M17 15 V12',
  template: 'M5 5 H19 V19 H5 Z M5 10 H19 M10 10 V19',
};

export function Icon({ name, size = 20, color = 'currentColor' }: { name: IconName; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      {name === 'play' ? <path d="M9 7 L17 12 L9 17 Z" fill={color} /> : null}
      {name === 'spark' ? <path d="M12 3 V21 M3 12 H21 M5.6 5.6 L18.4 18.4 M18.4 5.6 L5.6 18.4" stroke={color} strokeWidth={2.4} strokeLinecap="round" /> : null}
      {name !== 'play' && name !== 'spark'
        ? <path d={PATHS[name]} stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : null}
    </svg>
  );
}
