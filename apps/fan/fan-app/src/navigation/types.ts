import type { NavigatorScreenParams } from '@react-navigation/native';
import type { OrderLine } from '@contracts/fan';

export type TabParams = { Home: undefined; Calendar: undefined; Tickets: undefined; Moments: undefined; Profile: undefined };

/** What the purchase screens hand to each other. */
export interface Purchase { eventId: string; lines: OrderLine[]; addonIds: string[] }

export type RootParams = {
  Welcome: undefined;
  Login: undefined;
  SignUp: undefined;
  FollowArtists: { onboarding?: boolean } | undefined;
  PhotoOptIn: { onboarding?: boolean } | undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Event: { id: string };
  ChooseTickets: { eventId: string };
  AddOns: { eventId: string; lines: string };
  Checkout: { eventId: string; lines: string; addons?: string };
  Processing: { mode: 'order'; eventId: string; lines: string; addons?: string; pay: 'apple' | 'google' | 'saved' | 'new' } | { mode: 'claim'; offerId: string; qty: number; ticketType?: string };
  Confirmed: { orderId: string; tickets: number; points: number; eventId: string; pay?: string };
  Ticket: { id: string };
  Inbox: undefined;
  Offer: { id: string };
  Artist: { id: string };
  Following: undefined;
  Loyalty: undefined;
  Privacy: undefined;
  Moment: { showId: string; mediaId: string };
};

/** Lines travel in the URL on web ("ga:2,vip:1"), so a refresh keeps the basket. */
export const encodeLines = (lines: OrderLine[]) => lines.filter((l) => l.qty > 0).map((l) => `${l.ticketType}:${l.qty}`).join(',');
export const decodeLines = (s: string | undefined): OrderLine[] =>
  (s ?? '').split(',').filter(Boolean).map((p) => {
    const [ticketType, qty] = p.split(':');
    return { ticketType, qty: Math.max(1, Math.min(8, Number(qty) || 1)) };
  });
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootParams {}
  }
}
