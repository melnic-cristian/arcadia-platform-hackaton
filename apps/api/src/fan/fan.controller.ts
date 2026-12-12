import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../core/auth';
import { parse, parseId } from '../core/validate';
import { fan } from '../contracts';
import * as account from './account';
import * as events from './events';
import * as orders from './orders';
import './reset';

@Roles('fan', 'manager')
@Controller('fan')
export class FanController {
  @Get('home') home(@CurrentUser() u: AuthUser) { return account.home(u); }
  @Get('events') events(@CurrentUser() u: AuthUser, @Query() q: unknown) { return events.eventsList(u.id, parse(fan.EventsQuery, q)); }
  @Get('events/:id') event(@CurrentUser() u: AuthUser, @Param('id') id: string) { return events.eventDetail(u.id, parseId(id)); }
  @Get('addons') addons() { return events.addons(); }

  @Post('quote') @HttpCode(200) quote(@CurrentUser() u: AuthUser, @Body() body: unknown) { return orders.quote(u, body); }
  @Post('orders') order(@CurrentUser() u: AuthUser, @Body() body: unknown) { return orders.createOrder(u, body); }
  @Get('tickets') tickets(@CurrentUser() u: AuthUser, @Query() q: unknown) { return account.tickets(u, parse(fan.TicketsQuery, q).scope); }
  @Get('tickets/:id') ticket(@CurrentUser() u: AuthUser, @Param('id') id: string) { return account.ticket(u, parseId(id)); }

  @Get('inbox') inbox(@CurrentUser() u: AuthUser) { return account.inbox(u); }
  @Post('inbox/:id/read') @HttpCode(200) read(@CurrentUser() u: AuthUser, @Param('id') id: string) { return account.markRead(u, parseId(id)); }
  @Get('offers/:id') offer(@CurrentUser() u: AuthUser, @Param('id') id: string) { return orders.offerView(u, parseId(id)); }
  @Post('offers/:id/claim') claim(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: unknown) { return orders.claimOffer(u, parseId(id), body); }

  @Get('artists') artists(@CurrentUser() u: AuthUser) { return account.artists(u); }
  @Get('artists/:id') artist(@CurrentUser() u: AuthUser, @Param('id') id: string) { return account.artistProfile(u, parseId(id)); }
  @Post('follows/:artistId') @HttpCode(200) follow(@CurrentUser() u: AuthUser, @Param('artistId') id: string) { return account.setFollow(u, parseId(id), true); }
  @Delete('follows/:artistId') unfollow(@CurrentUser() u: AuthUser, @Param('artistId') id: string) { return account.setFollow(u, parseId(id), false); }
  @Get('loyalty') loyalty(@CurrentUser() u: AuthUser) { return account.loyalty(u); }
}
