/**
 * TanStack Query keys, one tree per domain. The sync map (sync.ts) invalidates by prefix,
 * so a key always starts with its domain and then the resource.
 */
type F = object | undefined;

export const qk = {
  platform: { me: ['platform', 'me'] as const, aiStatus: ['platform', 'ai-status'] as const },
  management: {
    all: ['management'] as const,
    filters: ['management', 'filters'] as const,
    overview: (f?: F) => ['management', 'overview', f ?? {}] as const,
    alerts: (q?: F) => ['management', 'alerts', q ?? {}] as const,
    events: (f?: F) => ['management', 'events', f ?? {}] as const,
    event: (id: string) => ['management', 'event', id] as const,
    disco: (q?: F) => ['management', 'disco', q ?? {}] as const,
    campaigns: ['management', 'campaigns'] as const,
    campaign: (id: string) => ['management', 'campaign', id] as const,
    campaignResults: (id: string) => ['management', 'campaign-results', id] as const,
    channels: (f?: F) => ['management', 'analytics', 'channels', f ?? {}] as const,
    releases: (f?: F) => ['management', 'analytics', 'releases', f ?? {}] as const,
    release: (id: string) => ['management', 'analytics', 'release', id] as const,
    songs: (channel: string, f?: F) => ['management', 'analytics', 'songs', channel, f ?? {}] as const,
    song: (id: string, channel: string, f?: F) => ['management', 'analytics', 'song', id, channel, f ?? {}] as const,
    songAll: (id: string) => ['management', 'analytics', 'song-all', id] as const,
    youtube: (f?: F) => ['management', 'analytics', 'youtube', f ?? {}] as const,
    video: (id: string, f?: F) => ['management', 'analytics', 'video', id, f ?? {}] as const,
    templates: ['management', 'templates'] as const,
    news: (q?: F) => ['management', 'news', q ?? {}] as const,
    newsItem: (id: string) => ['management', 'news-item', id] as const,
    fans: (f?: F) => ['management', 'fans', f ?? {}] as const,
    roster: (f?: F) => ['management', 'roster', f ?? {}] as const,
    signings: ['management', 'signings'] as const,
  },
  fan: {
    all: ['fan'] as const,
    home: ['fan', 'home'] as const,
    events: (q?: F) => ['fan', 'events', q ?? {}] as const,
    event: (id: string) => ['fan', 'event', id] as const,
    addons: ['fan', 'addons'] as const,
    tickets: (scope: string) => ['fan', 'tickets', scope] as const,
    ticket: (id: string) => ['fan', 'ticket', id] as const,
    inbox: ['fan', 'inbox'] as const,
    offer: (id: string) => ['fan', 'offer', id] as const,
    artists: ['fan', 'artists'] as const,
    artist: (id: string) => ['fan', 'artist', id] as const,
    loyalty: ['fan', 'loyalty'] as const,
  },
};
