import type { SeedModule } from '../src/core/boot';
import { artistSeed } from './artist';
import { coreSeed } from './core';
import { footageSeed } from './footage';
import { managementSeed } from './management';
import { managementAnalyticsSeed } from './management-analytics';
import { managementNewsSeed } from './management-news';
import { scoutSeed } from './scout';

// Order matters: core → management → scout → artist → footage.
export const SEEDS: SeedModule[] = [coreSeed, managementSeed, managementAnalyticsSeed, managementNewsSeed, scoutSeed, artistSeed, footageSeed];
