export const authSlides = [
  { key: 'tickets', eyebrow: 'Tickets', title: 'Your tickets, always with you', body: 'Buy in a few taps. Your QR code is in the app, ready at the door.' },
  { key: 'night', eyebrow: 'Add-ons', title: 'Make it a night', body: 'Add the after-party, a VIP upgrade or merch to pick up at the venue, in the same order.' },
  { key: 'moments', eyebrow: 'Moments', title: 'Find yourself in every show', body: 'Turn it on and get the photos and clips you appear in, from shows you had a ticket for. Only you see them.' },
  { key: 'loyalty', eyebrow: 'Loyalty', title: 'Perks that grow with you', body: 'Fan, Silver, Gold: every ticket and add-on earns points, and higher tiers get early access first.' },
  { key: 'artists', eyebrow: 'Artists', title: 'Never miss an artist you love', body: 'Follow the artists you like and get their new shows, presales and offers in your inbox first.' },
] as const;

export type AuthSlideKey = (typeof authSlides)[number]['key'];

export const AUTH_SLIDE_DURATION = 6000;
