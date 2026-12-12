import { artistPhoto } from '@ui/photos';
import { initials } from '../lib/format';

/** The artist's photo when there is one (packages/ui/photos.ts), otherwise initials. */
export function Avatar({ id, name, large }: { id: string; name: string; large?: boolean }) {
  const photo = artistPhoto(id);
  const cls = `avatar-sm${large ? ' lg' : ''}`;
  if (typeof photo === 'string') return <img className={`${cls} photo`} src={photo} alt="" />;
  return <span className={cls}>{initials(name)}</span>;
}
