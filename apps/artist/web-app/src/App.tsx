import { useMemo } from 'react';
import { StatusBar, View } from 'react-native';
import { NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Providers } from './lib/api';
import type { RootParamList } from './nav';
import { colors } from './ui/tokens';
import { LoginScreen } from './screens/LoginScreen';
import { InviteScreen } from './screens/InviteScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { CalendarScreen, ShowScreen } from './screens/CalendarScreen';
import { PerformanceScreen } from './screens/PerformanceScreen';
import { SongScreen } from './screens/SongScreen';
import { NewsDetailScreen, NewsScreen } from './screens/NewsScreen';
import { ClipScreen, FootageScreen, FootageShowScreen } from './screens/FootageScreen';

const Stack = createNativeStackNavigator<RootParamList>();

export default function App() {
  const linking = useMemo<LinkingOptions<RootParamList>>(() => ({
    prefixes: ['arcadia-artist://', 'https://artist.callantis.ro'],
    config: {
      screens: {
        Login: 'login',
        Invite: 'invite/:code',
        Onboarding: 'welcome',
        Home: '',
        Calendar: 'calendar',
        Show: 'calendar/:id',
        Performance: {
          path: 'performance',
          parse: { channel: (channel: string) => channel },
          stringify: { channel: (channel: string) => channel },
        },
        Song: 'songs/:id',
        News: {
          path: 'news',
          parse: { tone: (tone: string) => tone },
          stringify: { tone: (tone: string) => tone },
        },
        NewsDetail: 'news/:id',
        Footage: 'footage',
        FootageShow: 'footage/:showId',
        Clip: 'footage/:showId/clip/:mediaId',
      },
    },
  }), []);

  return (
    <SafeAreaProvider>
      <Providers>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <StatusBar barStyle="light-content" />
          <NavigationContainer linking={linking}>
            <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Invite" component={InviteScreen} />
              <Stack.Screen name="Onboarding" component={OnboardingScreen} />
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Calendar" component={CalendarScreen} />
              <Stack.Screen name="Show" component={ShowScreen} />
              <Stack.Screen name="Performance" component={PerformanceScreen} />
              <Stack.Screen name="Song" component={SongScreen} />
              <Stack.Screen name="News" component={NewsScreen} />
              <Stack.Screen name="NewsDetail" component={NewsDetailScreen} />
              <Stack.Screen name="Footage" component={FootageScreen} />
              <Stack.Screen name="FootageShow" component={FootageShowScreen} />
              <Stack.Screen name="Clip" component={ClipScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </Providers>
    </SafeAreaProvider>
  );
}
