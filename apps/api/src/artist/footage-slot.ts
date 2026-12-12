import type { artist } from '../contracts';

// The footage module owns clips. It plugs the Home block in here so the Artist module never reads footage tables.
type Slot = (artistId: string) => Promise<artist.ArtistHome['footage']>;
let slot: Slot | null = null;
export function setHomeFootage(s: Slot): void {
  slot = s;
}
export async function momentsNone(artistId: string): Promise<artist.ArtistHome['footage']> {
  if (!slot) return null;
  try {
    return await slot(artistId);
  } catch {
    return null;
  }
}
