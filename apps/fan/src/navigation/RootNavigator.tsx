import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, LinkingOptions, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@ui/tokens';
import { useLayout } from '../lib/layout';
import { useSession } from '../lib/session';
import { ArtistScreen } from '../screens/Artist';
import { CalendarScreen } from '../screens/Calendar';
import { EventScreen } from '../screens/Event';
import { FollowArtistsScreen } from '../screens/FollowArtists';
import { HomeScreen } from '../screens/Home';
import { InboxScreen } from '../screens/Inbox';
import { LoginScreen } from '../screens/Login';
import { LoyaltyScreen } from '../screens/Loyalty';
import { MomentScreen, MomentsScreen } from '../screens/Moments';
import { OfferScreen } from '../screens/Offer';
import { PhotoOptInScreen } from '../screens/PhotoOptIn';
import { PrivacyScreen } from '../screens/Privacy';
import { ProfileScreen } from '../screens/Profile';
import { AddOnsScreen, CheckoutScreen, ChooseTicketsScreen, ConfirmedScreen, ProcessingScreen } from '../screens/Purchase';
import { SignUpScreen } from '../screens/SignUp';
import { TicketScreen, TicketsScreen } from '../screens/Tickets';
import { WelcomeScreen } from '../screens/Welcome';
import { TabBar } from '../ui/Nav';
import { ArtistDesktop } from '../desktop/Artist';
import { CalendarDesktop } from '../desktop/Calendar';
import { CheckoutDesktop } from '../desktop/Checkout';
import { EventDesktop } from '../desktop/Event';
import { HomeDesktop } from '../desktop/Home';
import { InboxDesktop } from '../desktop/Inbox';
import { MomentsDesktop } from '../desktop/Moments';
import { ProfileDesktop } from '../desktop/Profile';
import { TicketsDesktop } from '../desktop/Tickets';
import type { RootParams, TabParams } from './types';

/** The phone screen, or its desktop frame (web ≥ 1024 px). Both read the same route params. */
function responsive(Phone: React.ComponentType, Desktop: React.ComponentType): React.ComponentType {
  const C = () => {
    const { isDesktop } = useLayout();
    return isDesktop ? <Desktop /> : <Phone />;
  };
  C.displayName = `Responsive(${Phone.displayName ?? Phone.name})`;
  return C;
}
const Home = responsive(HomeScreen, HomeDesktop);
const Calendar = responsive(CalendarScreen, CalendarDesktop);
const Tickets = responsive(TicketsScreen, TicketsDesktop);
const Moments = responsive(MomentsScreen, MomentsDesktop);
const Profile = responsive(ProfileScreen, ProfileDesktop);
const Event = responsive(EventScreen, EventDesktop);
const Checkout = responsive(CheckoutScreen, CheckoutDesktop);
const Ticket = responsive(TicketScreen, TicketsDesktop);
const Inbox = responsive(InboxScreen, InboxDesktop);
const Offer = responsive(OfferScreen, InboxDesktop);
const Artist = responsive(ArtistScreen, ArtistDesktop);

const Stack = createNativeStackNavigator<RootParams>();
const Tab = createBottomTabNavigator<TabParams>();

function Tabs() {
  const { isDesktop } = useLayout();
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bgBase } }}
      // Desktop web shows the left nav inside each screen instead of the bottom bar.
      tabBar={(p) => (isDesktop ? null : <TabBar active={p.state.routeNames[p.state.index] as keyof TabParams} onSelect={(k) => p.navigation.navigate(k)} />)}
    >
      <Tab.Screen name="Home" component={Home} options={{ title: 'Home' }} />
      <Tab.Screen name="Calendar" component={Calendar} options={{ title: 'Calendar' }} />
      <Tab.Screen name="Tickets" component={Tickets} options={{ title: 'Tickets' }} />
      <Tab.Screen name="Moments" component={Moments} options={{ title: 'Moments' }} />
      <Tab.Screen name="Profile" component={Profile} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

/** Same paths on web (real URLs) and as deep links (arcadia-fan://…). */
const linking: LinkingOptions<RootParams> = {
  prefixes: ['arcadia-fan://'],
  config: {
    screens: {
      Welcome: 'welcome', Login: 'login', SignUp: 'signup', FollowArtists: 'onboarding/artists', PhotoOptIn: 'face/photo',
      Tabs: { screens: { Home: '', Calendar: 'calendar', Tickets: 'tickets', Moments: 'moments', Profile: 'profile' } },
      Event: 'events/:id', ChooseTickets: 'events/:eventId/tickets', AddOns: 'events/:eventId/extras', Checkout: 'events/:eventId/checkout',
      Processing: 'processing', Confirmed: 'orders/:orderId', Ticket: 'tickets/:id', Inbox: 'inbox', Offer: 'offers/:id', Artist: 'artists/:id',
      Following: 'profile/following', Loyalty: 'profile/loyalty', Privacy: 'profile/privacy', Moment: 'moments/:showId/:mediaId',
    },
  },
};

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bgBase, card: colors.bgNav, text: colors.textPrimary, border: colors.borderDefault, primary: colors.accent } };

export function RootNavigator() {
  const { ready, user, onboarding } = useSession();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bgBase, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.accent} /></View>;
  return (
    <NavigationContainer linking={linking} theme={theme} documentTitle={{ formatter: (o) => (o?.title ? `${o.title} · Arcadia Sound` : 'Arcadia Sound') }}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgBase }, animation: 'slide_from_right' }}>
        {!user ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ title: 'Welcome' }} />
            <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
            <Stack.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Create account' }} />
          </>
        ) : (
          <>
            {onboarding ? <Stack.Screen name="FollowArtists" component={FollowArtistsScreen} options={{ title: 'Follow artists' }} /> : null}
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Event" component={Event} options={{ title: 'Show' }} />
            <Stack.Screen name="ChooseTickets" component={ChooseTicketsScreen} options={{ title: 'Choose tickets' }} />
            <Stack.Screen name="AddOns" component={AddOnsScreen} options={{ title: 'Extras' }} />
            <Stack.Screen name="Checkout" component={Checkout} options={{ title: 'Checkout' }} />
            <Stack.Screen name="Processing" component={ProcessingScreen} options={{ title: 'Confirming payment', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="Confirmed" component={ConfirmedScreen} options={{ title: 'Payment confirmed', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="Ticket" component={Ticket} options={{ title: 'Ticket' }} />
            <Stack.Screen name="Inbox" component={Inbox} options={{ title: 'Notifications' }} />
            <Stack.Screen name="Offer" component={Offer} options={{ title: 'Offer' }} />
            <Stack.Screen name="Artist" component={Artist} options={{ title: 'Artist' }} />
            <Stack.Screen name="Following" component={FollowArtistsScreen} options={{ title: 'Following' }} />
            <Stack.Screen name="Loyalty" component={LoyaltyScreen} options={{ title: 'Loyalty' }} />
            <Stack.Screen name="Privacy" component={PrivacyScreen} options={{ title: 'Privacy & face data' }} />
            <Stack.Screen name="PhotoOptIn" component={PhotoOptInScreen} options={{ title: 'Your photo' }} />
            <Stack.Screen name="Moment" component={MomentScreen} options={{ title: 'Moment' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
