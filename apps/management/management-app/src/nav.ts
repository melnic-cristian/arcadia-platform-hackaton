import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootParamList = {
  Login: undefined;
  Overview: { view?: string } | undefined;
  Events: undefined;
  Event: { id: string };
  Fans: undefined;
  News: undefined;
  NewsDetail: { id: string };
  Campaigns: undefined;
  Campaign: { id: string };
  Templates: undefined;
  Template: { id: string };
  Roster: undefined;
  Song: { id: string };
  AddEvent: { artistId?: string } | undefined;
};
export type Nav = NativeStackNavigationProp<RootParamList>;
