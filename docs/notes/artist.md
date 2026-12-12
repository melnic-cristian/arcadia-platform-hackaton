# Artist API: where the code differs from the spec

Written by the backend session.

- **Extra fields.** `ScheduleItem.dateLabel`; `ArtistMe.platforms[].label`; `ArtistNewsItem.publishedAt`;
  `ArtistNews.footer`; `ArtistPerformance.channelLabel`, `source`, `demoData`; `ArtistSong.source`, `demoData`;
  `WeekPoint.from`; `Kpi.sub`.
- **Invite steps.** `artists.app_step` holds where the artist is: accepting the invite sets `profile`, the first
  `PATCH /artist/me` sets `connect`, `POST /artist/onboarding/complete` sets `done`. Roster artists from the seed are
  `done`.
- **Monthly listeners** is the stored figure; its change is the Spotify listener count on the last data day against
  28 days earlier. The other KPIs are sums over the last 28 full days (to 11 Dec) against the 28 days before, from the
  same daily tables Management reads.
- **Per channel KPIs.** Spotify: streams, monthly listeners, saves. Apple Music: plays, Shazams. YouTube: views, new
  subscribers.
- **Song page.** "Previous release" is the artist's song released just before, at the same number of days after its
  own release. `tiktok` is always null: there is no TikTok data for roster artists. `shazamCities[].changePct` is null.
- **News** covers the last 30 days; `weekCount` the last 7. "Heads-up" is Management's risk and negative. The detail
  leaves out risk, likely impact and actions.
- **Photo upload** (`POST /artist/me/photo`) needs object storage; until the footage module sets it up it answers 400.
- **First day** Home has no KPIs and no trend; `checklist` has five lines.
- **Reset** puts seeded artists' profile and connections back. Artists signed during the demo are removed by Scout's
  reset, with their Artist app account.
