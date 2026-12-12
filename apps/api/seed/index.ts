import type { SeedModule } from '../src/core/boot';
import { coreSeed } from './core';
import { managementSeed } from './management';
import { managementAnalyticsSeed } from './management-analytics';
import { managementNewsSeed } from './management-news';
import { scoutSeed } from './scout';

// Order matters: core → management → scout → artist → footage.
export const SEEDS: SeedModule[] = [coreSeed, managementSeed, managementAnalyticsSeed, managementNewsSeed, scoutSeed];
