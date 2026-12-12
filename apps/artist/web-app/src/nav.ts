import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootParamList = {
  Login: undefined;
  Invite: { code: string };
  Onboarding: undefined;
  Home: undefined;
  Calendar: undefined;
  Show: { id: string };
  Performance: { channel?: string };
  Song: { id: string };
  News: { tone?: string };
  NewsDetail: { id: string };
  Footage: undefined;
  FootageShow: { showId: string };
  Clip: { showId: string; mediaId: string };
};

export type Nav = NativeStackNavigationProp<RootParamList>;
