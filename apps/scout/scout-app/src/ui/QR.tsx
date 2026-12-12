import QRCode from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from './tokens';

/** A real QR code for `value` (the Artist app invite link). */
export function QR({ value, size = 160 }: { value: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    let path = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.modules.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
    return { d: path, n: count };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`} accessibilityLabel="Artist app invite QR code">
      <Rect x={-2} y={-2} width={n + 4} height={n + 4} fill={colors.text} />
      <Path d={d} fill={colors.onAccent} />
    </Svg>
  );
}
