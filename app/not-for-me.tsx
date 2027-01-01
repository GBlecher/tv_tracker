import { Link } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState, Poster } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { yearRange } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';

/** The shows marked "Not for me", where each can be taken off the list again. */
export default function NotForMeScreen() {
  const { rejected, restore } = useNotForMe();
  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 40, flexGrow: 1 }}
      data={rejected}
      keyExtractor={(s) => String(s.id)}
      ListHeaderComponent={
        rejected.length > 0 ? (
          <Text style={styles.intro}>
            These shows are hidden from your suggestions, and you see fewer like them. Remove one to have it suggested again.
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        <EmptyState icon="thumbs-down-outline" title="Nothing here" message="On Discover, hold down a show and choose “Not for me” to see fewer like it." />
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Link href={`/show/${item.id}`} asChild>
            <Pressable style={styles.show}>
              <Poster image={item.image} width={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.meta}>{[yearRange(item), item.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</Text>
              </View>
            </Pressable>
          </Link>
          <Pressable role="button" aria-label={`Remove ${item.name} from Not for me`} hitSlop={8} onPress={() => restore(item.id)} style={styles.remove}>
            <Text style={styles.removeText}>Remove</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.muted, fontSize: 14, lineHeight: 20, padding: 16 },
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
