import { useMemo } from 'react';
import { StatusBar, View } from 'react-native';
import { NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Providers } from './lib/api';
import type { RootParamList } from './nav';
import { colors } from './ui/tokens';
import { LoginScreen } from './screens/LoginScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { DiscoScreen, WatchlistScreen } from './screens/WatchlistScreen';
import { CompareScreen } from './screens/CompareScreen';
import { CardScreen, PipelineScreen } from './screens/PipelineScreen';
import { AddArtistScreen, OutreachScreen, SignScreen } from './screens/FormsScreens';
import { SignedScreen } from './screens/SignedScreen';

const Stack = createNativeStackNavigator<RootParamList>();

export default function App() {
  const linking = useMemo<LinkingOptions<RootParamList>>(() => ({
    prefixes: ['arcadia-scout://'],
    config: {
      screens: {
        Login: 'login',
        Discover: '',
        Profile: 'artists/:id',
        Watchlist: 'watchlist',
        Compare: 'compare',
        Pipeline: 'pipeline',
        Card: 'pipeline/:id',
        Signed: 'signed',
      },
    },
  }), []);

  return (
    <SafeAreaProvider>
      <Providers>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <StatusBar barStyle="light-content" />
          <NavigationContainer linking={linking}>
            <Stack.Navigator initialRouteName="Discover" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Discover" component={DiscoverScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="Watchlist" component={WatchlistScreen} />
              <Stack.Screen name="Compare" component={CompareScreen} />
              <Stack.Screen name="Pipeline" component={PipelineScreen} />
              <Stack.Screen name="Signed" component={SignedScreen} />
              <Stack.Group screenOptions={{ presentation: 'modal', contentStyle: { backgroundColor: colors.surface } }}>
                <Stack.Screen name="Disco" component={DiscoScreen} />
                <Stack.Screen name="Card" component={CardScreen} />
                <Stack.Screen name="Sign" component={SignScreen} />
                <Stack.Screen name="Outreach" component={OutreachScreen} />
                <Stack.Screen name="AddArtist" component={AddArtistScreen} />
              </Stack.Group>
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </Providers>
    </SafeAreaProvider>
  );
}
