import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../core/auth';
import { parse, parseId } from '../core/validate';
import { scout } from '../contracts';
import * as job from './job';
import * as pipeline from './pipeline';
import * as prospects from './prospects';
import './reset';
import * as watchlist from './watchlist';

@Roles('scout', 'manager')
@Controller('scout')
export class ScoutController {
  @Get('discover') discover(@CurrentUser() u: AuthUser, @Query() q: unknown) { return prospects.discover(u.id, parse(scout.DiscoverQuery, q)); }
  @Get('compare') compare(@CurrentUser() u: AuthUser, @Query() q: unknown) { return prospects.compare(u.id, parse(scout.CompareQuery, q).ids); }
  @Get('search') search(@CurrentUser() u: AuthUser, @Query() q: unknown) { return prospects.search(u.id, parse(scout.SearchQuery, q).q); }

  @Get('watchlist') watchlist(@CurrentUser() u: AuthUser, @Query() q: unknown) { return watchlist.watchlist(u, parse(scout.WatchlistQuery, q).period); }
  @Post('watchlist/:id') @HttpCode(200) watch(@CurrentUser() u: AuthUser, @Param('id') id: string) { return watchlist.setWatching(u, parseId(id), true); }
  @Delete('watchlist/:id') unwatch(@CurrentUser() u: AuthUser, @Param('id') id: string) { return watchlist.setWatching(u, parseId(id), false); }
  @Get('disco') disco(@CurrentUser() u: AuthUser, @Query() q: unknown) { return watchlist.disco(u, parse(scout.DiscoQuery, q).spikeId); }
  @Post('spikes/:id/log') @HttpCode(200) logSpike(@CurrentUser() u: AuthUser, @Param('id') id: string) { return pipeline.logSpike(u, parseId(id)); }

  @Get('pipeline') pipeline(@CurrentUser() u: AuthUser) { return pipeline.pipeline(u); }
  @Get('signed') signed() { return pipeline.signed(); }
  @Get('providers') providers() { return job.providerStatus(); }
  @Post('providers/run') @HttpCode(202) run(@Body() body: unknown) { return job.startRun(parse(scout.RunBody, body ?? {}).provider); }

  // "track" is declared before the :id routes so it is not read as an id.
  @Post('prospects/track') @HttpCode(200) track(@CurrentUser() u: AuthUser, @Body() body: unknown) { return job.trackLink(u, body); }
  @Get('prospects/:id') profile(@CurrentUser() u: AuthUser, @Param('id') id: string) { return prospects.profile(u.id, parseId(id)); }
  @Get('prospects/:id/card') card(@CurrentUser() u: AuthUser, @Param('id') id: string) { return pipeline.cardDetail(u, parseId(id)); }
  @Patch('prospects/:id/stage') stage(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: unknown) { return pipeline.setStage(u, parseId(id), body); }
  @Post('prospects/:id/notes') notes(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: unknown) { return pipeline.addNote(u, parseId(id), body); }
  @Post('prospects/:id/outreach') outreach(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: unknown) { return pipeline.logOutreach(u, parseId(id), body); }
  @Post('prospects/:id/sign') @HttpCode(200) sign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: unknown) { return pipeline.sign(u, parseId(id), body); }
  @Post('prospects/:id/invite/resend') @HttpCode(200) resend(@Param('id') id: string) { return pipeline.resendInvite(parseId(id)); }
}
