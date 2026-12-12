import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../core/auth';
import { parse, parseId } from '../core/validate';
import { management } from '../contracts';
import { computeAlerts, filterAlerts } from './alerts';
import * as analytics from './analytics';
import * as campaigns from './campaigns';
import { discoPanel } from './disco';
import { fansOverview, goldOffer } from './fans';
import { resolveFilters } from './filters';
import * as news from './news';
import './reset';
import * as roster from './roster';
import * as sales from './sales';
import * as templates from './templates';

const filters = (q: unknown) => resolveFilters(parse(management.FiltersQuery, q));

@Roles('manager')
@Controller('management')
export class ManagementController {
  // ---- filters, overview, events
  @Get('filters') filterOptions() { return sales.filterOptions(); }
  @Get('overview/sales') async overview(@Query() q: unknown) { return sales.overviewSales(await filters(q)); }
  @Get('alerts') async alerts(@Query() q: unknown) { return filterAlerts(await computeAlerts(), parse(management.AlertsQuery, q)); }
  @Get('events') async events(@Query() q: unknown) { return sales.eventsList(await filters(q)); }
  @Get('events/:id') event(@Param('id') id: string) { return sales.eventAnalytics(parseId(id)); }
  @Get('disco') disco(@Query() q: unknown) { return discoPanel(parse(management.DiscoQuery, q)); }

  // ---- campaigns
  @Post('campaigns/draft') draft(@Body() body: unknown, @CurrentUser() user: AuthUser) { return campaigns.draftCampaign(body, user); }
  @Get('campaigns') campaignList() { return campaigns.listCampaigns(); }
  @Get('campaigns/:id') campaign(@Param('id') id: string) { return campaigns.campaignView(parseId(id)); }
  @Patch('campaigns/:id') patchCampaign(@Param('id') id: string, @Body() body: unknown) { return campaigns.patchCampaign(parseId(id), body); }
  @Delete('campaigns/:id') deleteCampaign(@Param('id') id: string) { return campaigns.deleteCampaign(parseId(id)); }
  @Post('campaigns/:id/audience') @HttpCode(200) audience(@Param('id') id: string, @Body() body: unknown) { return campaigns.liveAudience(parseId(id), body); }
  @Post('campaigns/:id/rewrite') @HttpCode(200) rewrite(@Param('id') id: string) { return campaigns.rewriteCampaign(parseId(id)); }
  @Post('campaigns/:id/send') @HttpCode(200) send(@Param('id') id: string) { return campaigns.sendCampaign(parseId(id)); }
  @Get('campaigns/:id/results') results(@Param('id') id: string) { return campaigns.campaignResults(parseId(id)); }
  @Post('campaigns/:id/follow-up') followUp(@Param('id') id: string, @CurrentUser() user: AuthUser) { return campaigns.followUpCampaign(parseId(id), user); }

  // ---- analytics
  @Get('analytics/channels') async channels(@Query() q: unknown) { return analytics.channelsView(await filters(q)); }
  @Get('analytics/releases') async releases(@Query() q: unknown) { return analytics.releasesView(await filters(q)); }
  @Get('analytics/releases/:id') release(@Param('id') id: string) { return analytics.releaseDetail(parseId(id)); }
  @Get('analytics/tracks') async tracks(@Query() q: unknown) {
    const { channel, ...rest } = parse(management.ChannelQuery, q);
    return analytics.songsView(await resolveFilters(rest), channel);
  }
  @Get('analytics/tracks/:id/all') trackAll(@Param('id') id: string) { return analytics.songAllChannels(parseId(id)); }
  @Get('analytics/tracks/:id') async track(@Param('id') id: string, @Query() q: unknown) {
    const { channel, ...rest } = parse(management.ChannelQuery, q);
    return analytics.songDetail(parseId(id), await resolveFilters(rest), channel);
  }
  @Get('analytics/youtube') async youtube(@Query() q: unknown) { return analytics.youtubeView(await filters(q)); }
  @Get('analytics/videos/:id') async video(@Param('id') id: string, @Query() q: unknown) { return analytics.videoDetail(parseId(id), await filters(q)); }

  // ---- templates
  @Get('templates') templateList() { return templates.listTemplates(); }
  @Post('templates') createTemplate(@Body() body: unknown) { return templates.createTemplate(body); }
  @Post('templates/audience') @HttpCode(200) templateAudience(@Body() body: unknown) { return templates.templateAudience(parse(management.TemplateAudienceBody, body).audience); }
  @Patch('templates/:id') patchTemplate(@Param('id') id: string, @Body() body: unknown) { return templates.patchTemplate(parseId(id), body); }
  @Delete('templates/:id') deleteTemplate(@Param('id') id: string) { return templates.deleteTemplate(parseId(id)); }
  @Post('templates/:id/test') @HttpCode(200) testTemplate(@Param('id') id: string, @CurrentUser() user: AuthUser) { return campaigns.sendTemplateTest(parseId(id), user); }

  // ---- news
  @Get('news') async newsFeed(@Query() q: unknown) {
    const { tone, ...rest } = parse(management.NewsQuery, q);
    return news.newsFeed(await resolveFilters(rest), tone);
  }
  @Post('news/analyse') @HttpCode(200) analyse(@Body() body: unknown) { return news.analyseNews(Boolean(parse(management.NewsAnalyseBody, body).force)); }
  @Get('news/:id') newsDetail(@Param('id') id: string) { return news.newsDetail(parseId(id)); }
  @Post('news/:id/watch') @HttpCode(200) watch(@Param('id') id: string, @CurrentUser() user: AuthUser) { return news.watchStory(parseId(id), user.id); }

  // ---- fans, roster, signings
  @Get('fans') async fans(@Query() q: unknown) { return fansOverview(await filters(q)); }
  @Post('fans/gold-offer') goldOffer(@CurrentUser() user: AuthUser) { return goldOffer(user); }
  @Get('roster') async roster(@Query() q: unknown) { return roster.rosterView(await filters(q)); }
  @Get('signings') signings() { return roster.signings(); }
  @Post('artists/:id/invite/resend') @HttpCode(200) resend(@Param('id') id: string) { return roster.resendInvite(parseId(id)); }
  @Post('artists/:id/fan-page') @HttpCode(200) fanPage(@Param('id') id: string) { return roster.createFanPage(parseId(id)); }
  @Post('events') createEvent(@Body() body: unknown, @CurrentUser() user: AuthUser) { return roster.createEvent(body, user); }
  @Patch('schedule/:id') patchSchedule(@Param('id') id: string, @Body() body: unknown) { return roster.patchSchedule(parseId(id), body); }
}
