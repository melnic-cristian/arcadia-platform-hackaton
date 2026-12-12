import type { SeedModule } from '../src/core/boot';
import { seedPersonas } from '../src/scout/personas';

/** Scout personas (SEED §12). The data lives in src/scout/personas.ts because demo reset restores from it too. */
export const scoutSeed: SeedModule = { name: 'scout', version: '1', run: seedPersonas };
