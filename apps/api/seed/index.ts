import type { SeedModule } from '../src/core/boot';
import { coreSeed } from './core';

// Order matters: core → management → scout → artist → footage.
export const SEEDS: SeedModule[] = [coreSeed];
