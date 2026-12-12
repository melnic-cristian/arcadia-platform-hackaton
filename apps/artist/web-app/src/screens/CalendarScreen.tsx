import { ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { qk } from '@client';
import type { ShowDetail } from '@contracts/artist';
import type { Nav, RootParamList } from '../nav';
import { useApi } from '../lib/api';
import { errorText, useEntry } from '../lib/guard';
import { longWhen } from '@shared/copy';
import { ScheduleRow } from './HomeScreen';
import { BackButton, Shell, SignOutLink, useLayout } from '../ui/shell';
import { Icon } from '../ui/icons';
import { Card, EmptyCard, Overline, ScreenState, pagePad, type } from '../ui/ui';
import { colors } from '../ui/tokens';

export function CalendarScreen() {
  const { auth } = useEntry('app');
  return (
    <Shell>
      <CalendarBody enabled={!!auth.token} />
    </Shell>
  );
}

export function ShowScreen({ route, navigation }: NativeStackScreenProps<RootParamList, 'Show'>) {
  useEntry('app');
  const { phone } = useLayout();
  if (!phone) {
    return (
      <Shell>
        <CalendarBody enabled selectedId={route.params.id} />
      </Shell>
    );
  }
  return (
    <Shell tabs={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(false)}>
        <ShowBody id={route.params.id} onBack={() => navigation.goBack()} />
      </ScrollView>
    </Shell>
  );
}

function CalendarBody({ enabled, selectedId }: { enabled: boolean; selectedId?: string }) {
  const api = useApi();
  const nav = useNavigation<Nav>();
  const { desktop } = useLayout();
  const calendar = useQuery({ queryKey: qk.artist.calendar(), queryFn: () => api.artist.calendar(), enabled });
  return (
    <View style={{ flex: 1, flexDirection: desktop ? 'row' : 'column' }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={pagePad(desktop)}>
        <Text style={type.h1}>Calendar</Text>
        <Text style={type.caption}>Next 12 months · Demo data</Text>
        <ScreenState
          loading={calendar.isLoading}
          error={calendar.isError ? errorText(calendar.error) : null}
          onRetry={() => { void calendar.refetch(); }}
          empty={!calendar.data?.months.length ? <EmptyCard title="No shows yet" body="Booked shows appear here with the full day plan." /> : undefined}
        >
          <View style={{ gap: 12 }}>
            {calendar.data?.months.map((month) => (
              <View key={month.label} style={{ gap: 8 }}>
                <Overline>{month.label}</Overline>
                {month.items.map((item) => (
                  <ScheduleRow key={item.id} item={item} onPress={() => nav.navigate('Show', { id: item.id })} />
                ))}
              </View>
            ))}
            <SignOutLink />
          </View>
        </ScreenState>
      </ScrollView>
      {desktop && selectedId ? (
        <ScrollView style={{ width: 380, borderLeftWidth: 1, borderLeftColor: colors.border }} contentContainerStyle={{ padding: 24, gap: 12 }}>
          <ShowBody id={selectedId} />
        </ScrollView>
      ) : null}
    </View>
  );
}

export function ShowBody({ id, onBack }: { id: string; onBack?: () => void }) {
  const api = useApi();
  const show = useQuery({ queryKey: qk.artist.show(id), queryFn: () => api.artist.show(id) });
  return (
    <ScreenState loading={show.isLoading} error={show.isError ? errorText(show.error) : null} onRetry={() => { void show.refetch(); }}>
      {show.data ? <ShowDetailView show={show.data} onBack={onBack} /> : null}
    </ScreenState>
  );
}

function ShowDetailView({ show, onBack }: { show: ShowDetail; onBack?: () => void }) {
  const heading = show.city && show.venue && show.status !== 'festival' ? `${show.city} · ${show.venue}` : show.title.split(' · ')[0];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        {onBack ? <BackButton onPress={onBack} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={type.h2}>{heading}</Text>
          <Text style={type.caption}>{longWhen(show.startsAt)} · Demo data</Text>
        </View>
      </View>
      <Card>
        <Overline>Day plan</Overline>
        {show.dayPlan.length === 0 ? <Text style={type.caption}>No day plan yet.</Text> : null}
        {show.dayPlan.map((row) => {
          const accent = /soundcheck|your set/i.test(row.title);
          return (
            <View key={`${row.time}-${row.title}`} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={[type.caption, { color: accent ? colors.accent : colors.muted, width: 48 }]}>{row.time}</Text>
              <View style={{ flex: 1 }}>
                <Text style={type.smallStrong}>{row.title}</Text>
                {row.detail ? <Text style={type.micro}>{row.detail}</Text> : null}
              </View>
            </View>
          );
        })}
      </Card>
      <Card>
        <Overline>Contacts</Overline>
        {show.contacts.length === 0 ? <Text style={type.caption}>No contacts yet.</Text> : null}
        {show.contacts.map((person) => (
          <View key={`${person.role}-${person.name}`} style={{ gap: 2 }}>
            <Text style={type.smallStrong}>{person.name} · {person.role}</Text>
            {person.phone ? <Text style={type.micro}>{person.phone}</Text> : null}
          </View>
        ))}
      </Card>
      <Card>
        <Overline>Riders</Overline>
        {show.riders.length === 0 ? <Text style={type.caption}>No riders yet.</Text> : null}
        {show.riders.map((rider) => {
          const ok = rider.status === 'approved';
          return (
            <View key={rider.kind} style={{ flexDirection: 'row', gap: 8 }}>
              <Icon name={ok ? 'check' : 'trend'} color={ok ? colors.good : colors.warning} size={16} />
              <View style={{ flex: 1 }}>
                <Text style={type.smallStrong}>{rider.kind}</Text>
                {rider.detail ? <Text style={type.micro}>{rider.detail}</Text> : null}
              </View>
            </View>
          );
        })}
      </Card>
      <Text style={type.micro}>{show.footer}</Text>
    </View>
  );
}
