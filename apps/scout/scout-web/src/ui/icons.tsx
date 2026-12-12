export type IconName =
  | 'compass' | 'eye' | 'columns' | 'kanban' | 'check' | 'search' | 'filter' | 'star' | 'star-on' | 'back' | 'plus'
  | 'chev' | 'chev-down' | 'close' | 'logout' | 'music' | 'mail' | 'at' | 'link' | 'copy' | 'pencil' | 'trash'
  | 'trend' | 'clock' | 'external' | 'info' | 'phone' | 'lock';

const PATHS: Record<Exclude<IconName, 'star-on'>, string> = {
  compass: 'M12 3.5 A8.5 8.5 0 1 1 11.99 3.5 Z M15.5 8.5 L13.5 13.5 L8.5 15.5 L10.5 10.5 Z',
  eye: 'M2.5 12 C5 7 8.5 5 12 5 C15.5 5 19 7 21.5 12 C19 17 15.5 19 12 19 C8.5 19 5 17 2.5 12 Z M12 9 A3 3 0 1 1 11.99 9 Z',
  columns: 'M4 5 H20 V19 H4 Z M9.33 5 V19 M14.67 5 V19',
  kanban: 'M5 5 H9 V16 H5 Z M10 5 H14 V12 H10 Z M15 5 H19 V19 H15 Z',
  check: 'M5 12 L10 17 L19 7',
  search: 'M11 4.5 A6.5 6.5 0 1 1 10.99 4.5 Z M16 16 L20 20',
  filter: 'M4 6 H20 M7 12 H17 M10 18 H14',
  star: 'M12 3.8 L14.5 9 L20.2 9.7 L16 13.6 L17.1 19.3 L12 16.5 L6.9 19.3 L8 13.6 L3.8 9.7 L9.5 9 Z',
  back: 'M14 6 L8 12 L14 18',
  plus: 'M12 5 V19 M5 12 H19',
  chev: 'M10 7 L15 12 L10 17',
  'chev-down': 'M7 10 L12 15 L17 10',
  close: 'M6 6 L18 18 M18 6 L6 18',
  logout: 'M10 5 H5 V19 H10 M14 8 L18 12 L14 16 M18 12 H9',
  music: 'M9 17 V6 L19 4 V15 M9 17 A2.5 2.5 0 1 1 8.99 17 Z M19 15 A2.5 2.5 0 1 1 18.99 15 Z',
  mail: 'M4 6 H20 V18 H4 Z M4 7 L12 13 L20 7',
  at: 'M12 8.5 A3.5 3.5 0 1 1 11.99 8.5 Z M15.5 12 V13.5 A2.5 2.5 0 0 0 20.5 13.5 V12 A8.5 8.5 0 1 0 17 18.8',
  link: 'M10 14 L14 10 M8.5 11.5 L6.5 13.5 A3.5 3.5 0 0 0 11.5 18.5 L13.5 16.5 M15.5 12.5 L17.5 10.5 A3.5 3.5 0 0 0 12.5 5.5 L10.5 7.5',
  copy: 'M9 9 H19 V19 H9 Z M5 15 V5 H15',
  pencil: 'M5 19 L5.5 15.5 L15.5 5.5 L18.5 8.5 L8.5 18.5 Z M13.5 7.5 L16.5 10.5',
  trash: 'M5 7 H19 M10 7 V5 H14 V7 M7 7 L8 19 H16 L17 7 M10 11 V16 M14 11 V16',
  trend: 'M4 16 L10 10 L13 13 L20 6 M15 6 H20 V11',
  clock: 'M12 4 A8 8 0 1 1 11.99 4 Z M12 8 V12 L15 14',
  external: 'M14 5 H19 V10 M19 5 L11 13 M17 14 V19 H5 V7 H10',
  info: 'M12 4 A8 8 0 1 1 11.99 4 Z M12 11 V16 M12 8 V8.5',
  phone: 'M6 4 H9 L11 9 L8.5 10.5 C9.5 12.5 11.5 14.5 13.5 15.5 L15 13 L20 15 V18 C20 19 19 20 18 20 C10.5 19.5 4.5 13.5 4 6 C4 5 5 4 6 4 Z',
  lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11',
};

export function Icon({ name, size = 20, color = 'currentColor' }: { name: IconName; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      {name === 'star-on'
        ? <path d={PATHS.star} fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
        : <path d={PATHS[name]} stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** Disco, the green pixel mascot (Figma Shared modules 11:818), drawn on a 12 × 12 grid. */
export function DiscoMascot({ size = 22 }: { size?: number }) {
  const px: [number, number][] = [
    [5, 0], [6, 0], [5, 1], [6, 1],
    [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2],
    [2, 3], [9, 3], [2, 4], [9, 4], [2, 5], [9, 5], [2, 6], [9, 6],
    [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7],
    [3, 8], [8, 8], [1, 9], [2, 9], [3, 9], [8, 9], [9, 9], [10, 9],
  ];
  const eyes: [number, number][] = [[4, 4], [7, 4], [4, 5], [7, 5]];
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges" style={{ flex: 'none' }}>
      {px.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="var(--accent)" />)}
      {[3, 4, 5, 6, 7, 8].flatMap((x) => [3, 4, 5, 6].map((y) => <rect key={`f${x}-${y}`} x={x} y={y} width={1} height={1} fill="var(--accent-soft)" />))}
      {eyes.map(([x, y]) => <rect key={`e${x}-${y}`} x={x} y={y} width={1} height={1} fill="var(--accent)" />)}
    </svg>
  );
}
