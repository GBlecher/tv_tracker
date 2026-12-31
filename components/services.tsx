import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { useServices } from '@/store/services';

/** Where a show can be watched. Services the user has are highlighted. */
export function ServiceBadges({ services }: { services: string[] }) {
  const { isMine } = useServices();
  if (services.length === 0) return null;
  return (
    <View style={styles.badges}>
      {services.map((s) => {
        const mine = isMine(s);
        return (
          <View
            key={s}
            accessible
            accessibilityLabel={mine ? `${s}, one of your services` : s}
            style={[styles.badge, mine && styles.badgeMine]}>
            {mine && <Ionicons name="checkmark" size={11} color={colors.onAccent} />}
            <Text style={[styles.badgeText, mine && { color: colors.onAccent }]} numberOfLines={1}>
              {s}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

type Filter = { kind: 'all' } | { kind: 'mine' } | { kind: 'service'; name: string };

/** Filter state for a screen. Pass the services of every show on it to know which chips to offer. */
export function useServiceFilter(shows: string[][]) {
  const { mine } = useServices();
  const [picked, setFilter] = useState<Filter>({ kind: 'all' });

  const options = useMemo(() => {
    const count = new Map<string, number>();
    for (const services of shows) for (const s of services) count.set(s, (count.get(s) ?? 0) + 1);
    const rank = (s: string) => (mine.includes(s) ? 0 : 1);
    return [...count.keys()].sort((a, b) => rank(a) - rank(b) || count.get(b)! - count.get(a)! || a.localeCompare(b));
  }, [shows, mine]);

  // Fall back to "All" when the picked chip is gone (e.g. its last show was removed).
  const gone = (picked.kind === 'mine' && mine.length === 0) || (picked.kind === 'service' && !options.includes(picked.name));
  const filter: Filter = gone ? { kind: 'all' } : picked;

  const matches = (services: string[]) =>
    filter.kind === 'all' || services.some((s) => (filter.kind === 'mine' ? mine.includes(s) : s === filter.name));

  return { filter, setFilter, options, matches };
}

export function ServiceFilterBar({ filter, setFilter, options }: Omit<ReturnType<typeof useServiceFilter>, 'matches'>) {
  const { mine, isMine } = useServices();
  if (options.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.bar}
      contentContainerStyle={styles.barContent}>
      <Chip label="All" active={filter.kind === 'all'} onPress={() => setFilter({ kind: 'all' })} />
      {mine.length > 0 ? (
        <Chip label="My services" active={filter.kind === 'mine'} onPress={() => setFilter({ kind: 'mine' })} />
      ) : (
        <Chip label="+ Choose my services" onPress={() => router.push('/services')} />
      )}
      {options.map((name) => (
        <Chip
          key={name}
          label={name}
          highlighted={isMine(name)}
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
