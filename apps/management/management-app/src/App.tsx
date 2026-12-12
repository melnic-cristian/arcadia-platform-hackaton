import { StatusBar, View, ActivityIndicator } from 'react-native';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Providers, useAuth } from './lib/api';
import { FiltersProvider } from './lib/filters';
import type { RootParamList } from './nav';
import { colors } from './ui/tokens';
import { LoginScreen } from './screens/Login';
import { OverviewScreen } from './screens/Overview';
import { EventScreen, EventsScreen } from './screens/Events';
import { CampaignScreen, CampaignsScreen } from './screens/Campaigns';
import { TemplateScreen, TemplatesScreen } from './screens/Templates';
import { FansScreen } from './screens/Fans';
import { NewsDetailScreen, NewsScreen } from './screens/News';
import { RosterScreen } from './screens/Roster';
import { SongScreen } from './screens/Analytics';
import { AddEventScreen } from './screens/AddEvent';

const Stack = createNativeStackNavigator<RootParamList>();
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.nav, text: colors.text, border: colors.border, primary: colors.accent } };

function Root() {
  const { ready, token } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.accent} /></View>;
  return (
    <NavigationContainer theme={theme} linking={{ prefixes: ['arcadia-management://'], config: { screens: { Overview: '', Event: 'events/:id', Campaign: 'campaigns/:id', NewsDetail: 'news/:id', Roster: 'roster' } } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        {!token ? <Stack.Screen name="Login" component={LoginScreen} /> : (
          <>
            <Stack.Screen name="Overview" component={OverviewScreen} options={{ animation: 'none' }} />
            <Stack.Screen name="Events" component={EventsScreen} options={{ animation: 'none' }} />
            <Stack.Screen name="Fans" component={FansScreen} options={{ animation: 'none' }} />
            <Stack.Screen name="News" component={NewsScreen} options={{ animation: 'none' }} />
            <Stack.Screen name="Event" component={EventScreen} />
            <Stack.Screen name="NewsDetail" component={NewsDetailScreen} />
            <Stack.Screen name="Campaigns" component={CampaignsScreen} />
            <Stack.Screen name="Campaign" component={CampaignScreen} />
            <Stack.Screen name="Templates" component={TemplatesScreen} />
            <Stack.Screen name="Template" component={TemplateScreen} />
            <Stack.Screen name="Roster" component={RosterScreen} />
            <Stack.Screen name="Song" component={SongScreen} />
            <Stack.Screen name="AddEvent" component={AddEventScreen} options={{ presentation: 'modal' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Providers>
        <FiltersProvider>
          <StatusBar barStyle="light-content" />
          <Root />
        </FiltersProvider>
      </Providers>
    </SafeAreaProvider>
  );
}
