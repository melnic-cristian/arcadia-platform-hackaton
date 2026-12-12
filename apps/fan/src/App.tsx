import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@ui/tokens';
import { ApiError } from '@client/http';
import { SessionProvider, useSession } from './lib/session';
import { UnreadProvider } from './lib/unread';
import { useFanSync } from './lib/useFanSync';
import { RootNavigator } from './navigation/RootNavigator';

function Synced({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const unread = useFanSync(Boolean(user));
  return <UnreadProvider value={unread}>{children}</UnreadProvider>;
}

export default function App() {
  const [qc] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // 4xx answers are final (not found, not yours); network trouble gets two more tries.
        retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2,
      },
    },
  }));
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bgBase }}>
      <StatusBar barStyle="light-content" />
      <QueryClientProvider client={qc}>
        <SessionProvider>
          <Synced>
            <RootNavigator />
          </Synced>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
