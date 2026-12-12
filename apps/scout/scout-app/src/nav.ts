import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootParamList = {
  Login: undefined;
  Discover: undefined;
  Profile: { id: string };
  Watchlist: undefined;
  Disco: { spikeId: string; prospectId: string; pseudonym: string };
  Compare: { ids?: string } | undefined;
  Pipeline: undefined;
  Card: { id: string };
  Sign: { id: string };
  Outreach: { id: string };
  AddArtist: undefined;
  Signed: undefined;
};

export type Nav = NativeStackNavigationProp<RootParamList>;
