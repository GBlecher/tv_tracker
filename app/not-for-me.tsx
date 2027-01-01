import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState, Poster, SectionHeader } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { yearRange } from '@/lib/utils';
import { useNotForMe, type RejectedShow } from '@/store/notForMe';
import { useTracker } from '@/store/tracker';

/** Everything the user took out of their suggestions, where each can be brought back. */
export default function HiddenSuggestionsScreen() {
  const { rejected, restore, muted, unmute } = useNotForMe();
  const { shows } = useTracker();
  const disliked = rejected.filter((s) => !s.only);
  const hidden = rejected.filter((s) => s.only);

  if (rejected.length === 0 && muted.length === 0)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState
          icon="eye-outline"
          title="Nothing hidden"
          message="On Discover, hold down a show to hide it, or tap ••• beside “Because you watch” to change that row."
        />
      </View>
    );

  const rejectedRow = (s: RejectedShow) => (
    <Row key={s.id} id={s.id} name={s.name} image={s.image} meta={describe(s)} onRemove={() => restore(s.id)} />
  );
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      {disliked.length > 0 && (
        <>
          <SectionHeader title="Not for me" />
          <Text style={styles.note}>Hidden, and you see fewer shows like them.</Text>
          {disliked.map(rejectedRow)}
        </>
      )}
      {hidden.length > 0 && (
        <>
          <SectionHeader title="Hidden shows" />
          <Text style={styles.note}>Only these are hidden. Similar shows aren&apos;t affected.</Text>
          {hidden.map(rejectedRow)}
        </>
      )}
      {muted.length > 0 && (
        <>
          <SectionHeader title="No suggestions from" />
          <Text style={styles.note}>These are still in your shows. They just don&apos;t bring suggestions.</Text>
          {muted.map((s) => {
            const instead = s.replacedBy === undefined ? undefined : shows[s.replacedBy]?.name;
            return (
              <Row
                key={s.id}
                id={s.id}
                name={s.name}
                image={shows[s.id]?.image ?? null}
                meta={instead && `Switched for ${instead}`}
                onRemove={() => unmute(s.id)}
              />
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const describe = (s: RejectedShow) => [yearRange(s), s.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');

function Row({
  id,
  name,
  image,
  meta,
  onRemove,
}: {
  id: number;
  name: string;
  image: RejectedShow['image'];
  meta?: string;
  onRemove: () => void;
}) {
  return (
    <View style={styles.row}>
      <Link href={`/show/${id}`} asChild>
        <Pressable style={styles.show}>
          <Poster image={image} width={48} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name} numberOfLines={2}>
              {name}
            </Text>
            {!!meta && <Text style={styles.meta}>{meta}</Text>}
          </View>
        </Pressable>
      </Link>
      <Pressable role="button" aria-label={`Bring back ${name}`} hitSlop={8} onPress={onRemove} style={styles.remove}>
        <Text style={styles.removeText}>Bring back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.muted, fontSize: 14, lineHeight: 20, paddingHorizontal: 16, marginTop: -6, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  show: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13 },
  remove: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.cardAlt },
  removeText: { color: colors.text, fontWeight: '700', fontSize: 14 },
});
