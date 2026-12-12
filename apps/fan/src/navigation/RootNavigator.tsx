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
import type { RootParams, TabParams } from './types';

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
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Calendar" component={CalendarScreen} options={{ title: 'Calendar' }} />
      <Tab.Screen name="Tickets" component={TicketsScreen} options={{ title: 'Tickets' }} />
      <Tab.Screen name="Moments" component={MomentsScreen} options={{ title: 'Moments' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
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
            <Stack.Screen name="Event" component={EventScreen} options={{ title: 'Show' }} />
            <Stack.Screen name="ChooseTickets" component={ChooseTicketsScreen} options={{ title: 'Choose tickets' }} />
            <Stack.Screen name="AddOns" component={AddOnsScreen} options={{ title: 'Extras' }} />
            <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout' }} />
            <Stack.Screen name="Processing" component={ProcessingScreen} options={{ title: 'Confirming payment', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="Confirmed" component={ConfirmedScreen} options={{ title: 'Payment confirmed', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="Ticket" component={TicketScreen} options={{ title: 'Ticket' }} />
            <Stack.Screen name="Inbox" component={InboxScreen} options={{ title: 'Notifications' }} />
            <Stack.Screen name="Offer" component={OfferScreen} options={{ title: 'Offer' }} />
            <Stack.Screen name="Artist" component={ArtistScreen} options={{ title: 'Artist' }} />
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
