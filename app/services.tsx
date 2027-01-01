import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SectionHeader } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { MAIN_SERVICES } from '@/lib/services';
import { useMyShows } from '@/lib/useMyShows';
import { useServices } from '@/store/services';

export default function ServicesScreen() {
  const { mine } = useServices();
  const { progress } = useMyShows();
  // Smaller services the user's own shows are on, plus anything picked earlier so it can always be switched off.
  const others = useMemo(
    () =>
      [...new Set([...mine, ...progress.flatMap((p) => p.services)])]
        .filter((s) => !MAIN_SERVICES.includes(s))
        .sort((a, b) => a.localeCompare(b)),
    [mine, progress]
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.intro}>
        Pick the services you use. They are highlighted across the app, and you can filter your shows by them.
      </Text>
      <ServiceList names={MAIN_SERVICES} />
      {others.length > 0 && (
        <>
          <SectionHeader title="Other services from your shows" />
          <ServiceList names={others} />
        </>
      )}
    </ScrollView>
  );
}

function ServiceList({ names }: { names: string[] }) {
  const { isMine, toggle } = useServices();
  return (
    <View style={styles.list}>
      {names.map((name) => {
        const on = isMine(name);
        return (
          <Pressable
            key={name}
            onPress={() => toggle(name)}
            role="checkbox"
            aria-checked={on}
            aria-label={name}
            style={[styles.row, on && styles.rowOn]}>
            <Text style={styles.name}>{name}</Text>
            <Ionicons
              name={on ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={on ? colors.accent : colors.muted}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.muted, fontSize: 14, lineHeight: 20, padding: 16 },
  list: { paddingHorizontal: 16, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.card,
    backgroundColor: colors.card,
  },
  rowOn: { borderColor: colors.accent },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
