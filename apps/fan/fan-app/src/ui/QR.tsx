import QRCode from 'qrcode';
import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '@ui/tokens';

/** A real QR code for `value`, drawn with react-native-svg (works on iOS, Android and web). */
export function QR({ value, size = 200 }: { value: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    let path = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.modules.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
    return { d: path, n: count };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`-1 -1 ${n + 2} ${n + 2}`} accessibilityLabel="Ticket QR code">
      <Rect x={-1} y={-1} width={n + 2} height={n + 2} fill={colors.lightSurface} />
      <Path d={d} fill={colors.textOnAccent} />
    </Svg>
  );
}
