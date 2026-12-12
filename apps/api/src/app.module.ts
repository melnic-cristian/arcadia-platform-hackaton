import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ArtistController } from './artist/artist.controller';
import { AuthGuard } from './core/auth';
import { FanController } from './fan/fan.controller';
import { FootageController } from './footage/footage.controller';
import { FootageBoot } from './footage/reset';
import { ManagementController } from './management/management.controller';
import { ScoutSchedule } from './scout/job';
import { ScoutController } from './scout/scout.controller';
import { PlatformController } from './platform/platform.controller';

@Module({
  controllers: [PlatformController, ManagementController, FanController, ScoutController, ArtistController, FootageController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }, ScoutSchedule, FootageBoot],
})
export class AppModule {}
