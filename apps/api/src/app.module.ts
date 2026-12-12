import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './core/auth';
import { FanController } from './fan/fan.controller';
import { ManagementController } from './management/management.controller';
import { PlatformController } from './platform/platform.controller';

@Module({
  controllers: [PlatformController, ManagementController, FanController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
