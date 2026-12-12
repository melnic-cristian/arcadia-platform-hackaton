import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ArtistController } from './artist/artist.controller';
import { AuthGuard } from './core/auth';
import { FanController } from './fan/fan.controller';
import { ManagementController } from './management/management.controller';
import { ScoutSchedule } from './scout/job';
import { ScoutController } from './scout/scout.controller';
import { PlatformController } from './platform/platform.controller';

@Module({
  controllers: [PlatformController, ManagementController, FanController, ScoutController, ArtistController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }, ScoutSchedule],
})
export class AppModule {}
