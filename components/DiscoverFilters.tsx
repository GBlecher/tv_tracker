import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ServiceFilterBar, useServiceFilter } from '@/components/services';
import { Button, Chip, EmptyState } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { servicesOf } from '@/lib/services';
import type { ListShow } from '@/lib/tvmaze';
import { useTracker } from '@/store/tracker';

const TYPES = ['Scripted', 'Animation', 'Reality', 'Documentary', 'Talk Show', 'Game Show', 'Variety', 'News', 'Sports'];
const RATINGS = [6, 7, 8];
const LANGUAGES = ['English', 'Hebrew', 'Spanish', 'French', 'German', 'Italian', 'Russian', 'Turkish', 'Korean', 'Japanese', 'Chinese', 'Hindi'];

const YEAR = new Date().getFullYear();
export const RELEASED: { label: string; years: [number | null, number | null] }[] = [
  { label: `${YEAR - 1}–${YEAR}`, years: [YEAR - 1, null] },
  { label: '2020s', years: [2020, 2029] },
  { label: '2010s', years: [2010, 2019] },
  { label: '2000s', years: [2000, 2009] },
  { label: '1990s', years: [1990, 1999] },
  { label: 'Before 1990', years: [null, 1989] },
];

interface Filters {
  /** A show matches when it has any of these. */
  categories: string[];
  type: string | null;
  minRating: number | null;
  status: 'running' | 'ended' | null;
  hideMine: boolean;
  /** Only offered for the full list of shows. */
  released: string | null;
  language: string | null;
}
const NO_FILTERS: Filters = { categories: [], type: null, minRating: null, status: null, hideMine: false, released: null, language: null };

/**
 * All of Discover's filters. "For you" and searching share one choice; the full list (`everyShow`) has
 * its own, with more options and the user's own shows hidden to begin with.
 */
export function useDiscoverFilters({ everyShow = false } = {}) {
  const { isFollowing } = useTracker();
  const { matches: onService, ...service } = useServiceFilter();
  const [filters, setFilters] = useState<Filters>({ ...NO_FILTERS, hideMine: everyShow });
  const f = filters;

  const matches = (show?: ListShow | null) =>
    !!show &&
    onService(servicesOf(show)) &&
    (f.categories.length === 0 || f.categories.some((c) => show.genres.includes(c))) &&
    (!f.type || show.type === f.type) &&
    (f.minRating == null || (show.rating.average ?? 0) >= f.minRating) &&
    (!f.status || (show.status === 'Ended') === (f.status === 'ended')) &&
    !(f.hideMine && isFollowing(show.id));

  const panelCount = [f.type, f.minRating, f.status, f.hideMine !== everyShow, f.released, f.language].filter(Boolean).length;
  return {
    everyShow,
    matches,
    service,
    filters,
    panelCount,
    active: panelCount > 0 || f.categories.length > 0 || service.filter.kind !== 'all',
    update: (change: Partial<Filters>) => setFilters((old) => ({ ...old, ...change })),
    clear: () => {
      setFilters({ ...NO_FILTERS, hideMine: everyShow });
      service.setFilter({ kind: 'all' });
    },
  };
}

export type DiscoverFilterState = ReturnType<typeof useDiscoverFilters>;

/** Categories of the given shows, most common first. Picked ones always stay so they can be switched off. */
function categoriesOf(shows: ListShow[], picked: string[]) {
  const count = new Map<string, number>(picked.map((c) => [c, 0]));
  for (const s of shows) for (const g of s.genres) count.set(g, (count.get(g) ?? 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
}

export function DiscoverFilterBar({
  state,
  shows = [],
  categories,
}: {
  state: DiscoverFilterState;
  /** The shows on screen, to offer only their categories. */
  shows?: ListShow[];
  /** Or a fixed list of categories. */
  categories?: string[];
}) {
  const [open, setOpen] = useState(false);
  const { filters: f, update, panelCount } = state;
  const toggleCategory = (c: string) =>
    update({ categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] });

  return (
    <View>
      <ServiceFilterBar {...state.service} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.bar}
        contentContainerStyle={styles.barContent}>
        <Pressable
          onPress={() => setOpen(true)}
          role="button"
          aria-label={panelCount ? `More filters, ${panelCount} on` : 'More filters'}
          style={[styles.more, panelCount > 0 && { borderColor: colors.accent }]}>
          <Ionicons name="options-outline" size={16} color={panelCount ? colors.accent : colors.text} />
          <Text style={[styles.moreText, panelCount > 0 && { color: colors.accent }]}>
            Filters{panelCount ? ` (${panelCount})` : ''}
          </Text>
        </Pressable>
        {(categories ?? categoriesOf(shows, f.categories)).map((c) => (
          <Chip key={c} label={c} active={f.categories.includes(c)} onPress={() => toggleCategory(c)} />
        ))}
      </ScrollView>
      <FilterPanel visible={open} onClose={() => setOpen(false)} state={state} />
    </View>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      icon="funnel-outline"
      title="No matching shows"
      message="Nothing here fits all of your filters."
      action={<Button title="Clear filters" onPress={onClear} />}
    />
  );
}

function FilterPanel({ visible, onClose, state }: { visible: boolean; onClose: () => void; state: DiscoverFilterState }) {
  const insets = useSafeAreaInsets();
  const { filters: f, update } = state;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} aria-label="Close filters" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <ScrollView contentContainerStyle={{ gap: 18 }}>
          <Group title="Type">
            <Chip label="Any" active={!f.type} onPress={() => update({ type: null })} />
            {TYPES.map((t) => (
              <Chip key={t} label={t} active={f.type === t} onPress={() => update({ type: t })} />
            ))}
          </Group>
          <Group title="Rating">
            <Chip label="Any" active={f.minRating == null} onPress={() => update({ minRating: null })} />
            {RATINGS.map((r) => (
              <Chip key={r} label={`${r}+`} active={f.minRating === r} onPress={() => update({ minRating: r })} />
            ))}
          </Group>
          <Group title="Status">
            <Chip label="Any" active={!f.status} onPress={() => update({ status: null })} />
            <Chip label="Still going" active={f.status === 'running'} onPress={() => update({ status: 'running' })} />
            <Chip label="Ended" active={f.status === 'ended'} onPress={() => update({ status: 'ended' })} />
          </Group>
          {state.everyShow && (
            <>
              <Group title="Released">
                <Chip label="Any time" active={!f.released} onPress={() => update({ released: null })} />
                {RELEASED.map(({ label }) => (
                  <Chip key={label} label={label} active={f.released === label} onPress={() => update({ released: label })} />
                ))}
              </Group>
              <Group title="Language">
                <Chip label="Any" active={!f.language} onPress={() => update({ language: null })} />
                {LANGUAGES.map((l) => (
                  <Chip key={l} label={l} active={f.language === l} onPress={() => update({ language: l })} />
                ))}
              </Group>
            </>
          )}
          <Group title="My shows">
            <Chip label="Include" active={!f.hideMine} onPress={() => update({ hideMine: false })} />
            <Chip label="Hide ones I follow" active={f.hideMine} onPress={() => update({ hideMine: true })} />
          </Group>
        </ScrollView>
        <View style={styles.actions}>
          <Button title="Clear all" variant="secondary" onPress={state.clear} style={{ flex: 1 }} />
          <Button title="Done" onPress={onClose} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0, flexShrink: 0 },
  barContent: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
  },
  moreText: { color: colors.text, fontWeight: '700', fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '80%',
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 20,
    gap: 20,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.card,
  },
  groupTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
});
