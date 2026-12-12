import Svg, { Path } from 'react-native-svg';

export function Icon({ name, color, size = 20 }: { name: 'home' | 'calendar' | 'trend' | 'news' | 'film' | 'back' | 'check' | 'play'; color: string; size?: number }) {
  const props = { width: size, height: size, viewBox: '0 0 24 24' };
  const stroke = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'home') return <Svg {...props}><Path d="M4 11 L12 4 L20 11 V20 H15 V14 H9 V20 H4 Z" {...stroke} /></Svg>;
  if (name === 'calendar') return <Svg {...props}><Path d="M5 6 H19 V20 H5 Z M5 10 H19 M8 4 V7 M16 4 V7" {...stroke} /></Svg>;
  if (name === 'trend') return <Svg {...props}><Path d="M4 16 L10 10 L13 13 L20 6 M15 6 H20 V11" {...stroke} /></Svg>;
  if (name === 'news') return <Svg {...props}><Path d="M6 5 H16 L19 8 V19 H6 Z M9 12 H16 M9 16 H14" {...stroke} /></Svg>;
  if (name === 'film') return <Svg {...props}><Path d="M4 7 H20 V17 H4 Z M8 7 V17 M16 7 V17" {...stroke} /></Svg>;
  if (name === 'back') return <Svg {...props}><Path d="M14 6 L8 12 L14 18" {...stroke} /></Svg>;
  if (name === 'check') return <Svg {...props}><Path d="M5 12 L10 17 L19 7" {...stroke} /></Svg>;
  return <Svg {...props}><Path d="M9 7 L17 12 L9 17 Z" fill={color} /></Svg>;
}
