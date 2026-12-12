import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Public, requireArtistId, Roles } from '../core/auth';
import { parse, parseId } from '../core/validate';
import { artist } from '../contracts';
import * as me from './me';
import * as news from './news';
import * as numbers from './numbers';
import './reset';
import * as schedule from './schedule';

/** The artist always comes from the caller's user row, never from the request. */
@Roles('artist')
@Controller('artist')
export class ArtistController {
  @Public() @Get('invites/:code') invite(@Param('code') code: string) { return me.invitePreview(code); }
  @Public() @Post('invites/:code/accept') @HttpCode(200) accept(@Param('code') code: string, @Body() body: unknown) { return me.acceptInvite(code, body); }

  @Get('me') me(@CurrentUser() u: AuthUser) { return me.me(requireArtistId(u)); }
  @Patch('me') patch(@CurrentUser() u: AuthUser, @Body() body: unknown) { return me.patchMe(u, body); }
  @Post('me/photo') @HttpCode(200) photo(@CurrentUser() u: AuthUser, @Body() body: unknown) { return me.setPhoto(u, body); }
  @Post('platforms/:platform/connect') @HttpCode(200) connect(@CurrentUser() u: AuthUser, @Param('platform') p: string) { return me.connect(u, p); }
  @Post('onboarding/complete') @HttpCode(200) complete(@CurrentUser() u: AuthUser) { return me.completeOnboarding(u); }

  @Get('home') home(@CurrentUser() u: AuthUser) { return numbers.home(requireArtistId(u)); }
  @Get('calendar') calendar(@CurrentUser() u: AuthUser, @Query() q: unknown) { return schedule.calendar(requireArtistId(u), parse(artist.CalendarQuery, q)); }
  @Get('calendar/:id') show(@CurrentUser() u: AuthUser, @Param('id') id: string) { return schedule.show(requireArtistId(u), parseId(id)); }
  @Get('performance') performance(@CurrentUser() u: AuthUser, @Query() q: unknown) { return numbers.performance(requireArtistId(u), parse(artist.PerformanceQuery, q)); }
  @Get('songs/:trackId') song(@CurrentUser() u: AuthUser, @Param('trackId') id: string) { return numbers.song(requireArtistId(u), parseId(id)); }
  @Get('news') news(@CurrentUser() u: AuthUser, @Query() q: unknown) { return news.list(requireArtistId(u), parse(artist.NewsQuery, q).tone); }
  @Get('news/:id') newsDetail(@CurrentUser() u: AuthUser, @Param('id') id: string) { return news.detail(requireArtistId(u), parseId(id)); }
}
