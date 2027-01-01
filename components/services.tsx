import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { MAIN_SERVICES } from '@/lib/services';
import { useServices } from '@/store/services';

/** Where a show can be watched. Services the user has are highlighted. */
export function ServiceBadges({ services }: { services: string[] }) {
  if (services.length === 0) return null;
  return (
    <View style={styles.badges}>
      {services.map((s) => (
        <ServiceBadge key={s} name={s} />
      ))}
    </View>
  );
}

export function ServiceBadge({ name }: { name: string }) {
  const mine = useServices().isMine(name);
  return (
    <View accessible accessibilityLabel={mine ? `${name}, one of your services` : name} style={[styles.badge, mine && styles.badgeMine]}>
      {mine && <Ionicons name="checkmark" size={11} color={colors.onAccent} />}
      <Text style={[styles.badgeText, mine && { color: colors.onAccent }]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

type Filter = { kind: 'all' } | { kind: 'mine' } | { kind: 'service'; name: string };

/** Service filter for a screen: everything, any of the user's services, or one of them. */
export function useServiceFilter() {
  const { mine } = useServices();
  const [picked, setFilter] = useState<Filter>({ kind: 'all' });

  // Fall back to "All" when the picked chip is gone because the service was switched off in settings.
  const gone = (picked.kind === 'mine' && mine.length === 0) || (picked.kind === 'service' && !mine.includes(picked.name));
  const filter: Filter = gone ? { kind: 'all' } : picked;

  const matches = (services: string[]) =>
    filter.kind === 'all' || services.some((s) => (filter.kind === 'mine' ? mine.includes(s) : s === filter.name));

  return { filter, setFilter, matches };
}

export function ServiceFilterBar({ filter, setFilter }: Omit<ReturnType<typeof useServiceFilter>, 'matches'>) {
  const { mine } = useServices();
  // Same order as the settings screen, with less common services last.
  const names = useMemo(
    () => [...MAIN_SERVICES.filter((s) => mine.includes(s)), ...mine.filter((s) => !MAIN_SERVICES.includes(s)).sort()],
    [mine]
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.bar}
      contentContainerStyle={styles.barContent}>
      <Chip label="All" active={filter.kind === 'all'} onPress={() => setFilter({ kind: 'all' })} />
      {names.length > 0 ? (
        <Chip label="My services" active={filter.kind === 'mine'} onPress={() => setFilter({ kind: 'mine' })} />
      ) : (
        <Chip label="+ Choose my services" onPress={() => router.push('/services')} />
      )}
      {names.map((name) => (
        <Chip
          key={name}
          label={name}
          active={filter.kind === 'service' && filter.name === name}
          onPress={() => setFilter({ kind: 'service', name })}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: '100%',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
  },
  badgeMine: { backgroundColor: colors.accent },
  badgeText: { color: colors.muted, fontWeight: '700', fontSize: 11, flexShrink: 1 },
  bar: { flexGrow: 0, flexShrink: 0 },
  barContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
});

export const badgeRow = styles.badges;
