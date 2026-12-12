import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import type { Q } from '../core/db';
import { deletePrefix } from '../core/storage';
import { setHomeFootage } from '../artist/footage-slot';
import { setPhotoStore } from '../artist/me';
import { setMomentsProvider } from '../fan/moments';
import { registerResetHook } from '../platform/registries';
import { artistHome, moments, photoStore } from './footage';
import { ensureShowcase } from './shows';

/** Footage side of demo reset: every stored face, match and cut clip goes. Uploaded show media stays. */
async function reset(q: Q): Promise<void> {
  await q.exec(`delete from footage_matches`);
  await q.exec(`delete from face_references`);
  await q.exec(`update users set face_photo_key = null where face_photo_key is not null`);
  await q.exec(`delete from fan_notifications where kind = 'footage' and not is_seed`);
  await q.exec(`update event_media set scan_status = 'none', scanned_at = null where scan_status <> 'none'`);
  await ensureShowcase(q);
  // Objects are removed after the rows: a failure here leaves files nobody can reach, never the other way round.
  void deletePrefix('clips/').catch(() => console.error('[footage] could not clear clips'));
  void deletePrefix('faces/').catch(() => console.error('[footage] could not clear selfies'));
}

registerResetHook({ name: 'footage', order: 20, run: reset });
setMomentsProvider(moments);
setHomeFootage(artistHome);
setPhotoStore(photoStore);

/** Team accounts are created at boot, after the seeds: their showcase attendance is added here. */
@Injectable()
export class FootageBoot implements OnApplicationBootstrap {
  async onApplicationBootstrap(): Promise<void> {
    await ensureShowcase().catch(() => console.error('[footage] showcase attendance not set'));
  }
}
