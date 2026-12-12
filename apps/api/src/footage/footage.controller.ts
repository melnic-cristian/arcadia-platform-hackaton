import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../core/auth';
import { parseId } from '../core/validate';
import * as footage from './footage';

@Controller()
export class FootageController {
  // Fans only: a manager signed in to the Fan app has no face data.
  @Roles('fan') @Patch('fan/footage/consent') consent(@CurrentUser() u: AuthUser, @Body() body: unknown) { return footage.setConsent(u, body); }
  @Roles('fan') @Post('fan/footage/face') @HttpCode(200) addFace(@CurrentUser() u: AuthUser, @Body() body: unknown) { return footage.addFace(u, body); }
  @Roles('fan') @Delete('fan/footage/face') deleteFace(@CurrentUser() u: AuthUser) { return footage.deleteFace(u); }
  @Roles('fan') @Get('fan/footage') mine(@CurrentUser() u: AuthUser) { return footage.fanFootage(u); }
  @Roles('fan') @Post('fan/footage/seen') @HttpCode(200) seen(@CurrentUser() u: AuthUser, @Body() body: unknown) { return footage.markSeen(u, body); }
  @Roles('fan') @Post('fan/footage/:mediaId/hide') @HttpCode(200) hide(@CurrentUser() u: AuthUser, @Param('mediaId') id: string) { return footage.hide(u, parseId(id)); }

  @Roles('manager') @Post('management/media/upload-url') @HttpCode(200) uploadUrl(@Body() body: unknown) { return footage.uploadUrl(body); }
  @Roles('manager') @Post('management/media/:id/complete') @HttpCode(200) complete(@Param('id') id: string, @Body() body: unknown) { return footage.complete(parseId(id), body ?? {}); }
  @Roles('manager') @Delete('management/media/:id') remove(@Param('id') id: string) { return footage.removeMedia(parseId(id)); }
  @Roles('manager') @Get('management/shows') shows() { return footage.shows(); }
  @Roles('manager') @Get('management/shows/:showId/media') showMedia(@Param('showId') id: string) { return footage.showMedia(parseId(id)); }

  @Roles('artist') @Get('artist/footage') artistShows(@CurrentUser() u: AuthUser) { return footage.artistShows(u); }
  @Roles('artist') @Get('artist/footage/:showId') artistShow(@CurrentUser() u: AuthUser, @Param('showId') id: string) { return footage.artistShow(u, parseId(id)); }
}
