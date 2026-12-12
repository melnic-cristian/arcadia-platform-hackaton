import QRCode from 'qrcode';
import { useMemo } from 'react';

/** A real QR code for `value` (the Artist app invite link). */
export function QR({ value }: { value: string }) {
  const { d, n } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    let path = '';
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.modules.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
    return { d: path, n: count };
  }, [value]);
  return (
    <div className="qr">
      <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label="Artist app invite QR code" shapeRendering="crispEdges">
        <path d={d} fill="#0b0b10" />
      </svg>
    </div>
  );
}
