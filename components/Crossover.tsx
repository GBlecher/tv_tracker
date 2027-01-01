import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Poster } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { getCrossover, type CrossoverPart } from '@/lib/crossovers';
import type { Episode, Show } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { epCode, formatEpDate } from '@/lib/utils';
import { useTracker } from '@/store/tracker';

const label = (p: CrossoverPart) => `${p.show.name} ${epCode(p.episode)}`;

/** "Crossover" tag for lists. Says where the story continues when that's in another show. */
export function CrossoverTag({ parts, episodeId }: { parts?: CrossoverPart[]; episodeId: number }) {
  if (!parts) return null;
  const i = parts.findIndex((p) => p.episode.id === episodeId);
  const next = parts[i + 1];
  const elsewhere = next && next.show.id !== parts[i].show.id;
  return (
    <View style={styles.tag}>
      <Ionicons name="git-compare-outline" size={12} color={colors.accent} />
      <Text style={styles.tagText} numberOfLines={3}>
        Crossover part {i + 1} of {parts.length}
        {elsewhere ? ` · continues in ${label(next)}` : ''}
      </Text>
    </View>
  );
}

/** One-line version of the reminder below, for the season list. */
export function WatchFirstTag({ parts }: { parts: CrossoverPart[] }) {
  if (parts.length === 0) return null;
  return (
    <View style={styles.tag}>
      <Ionicons name="alert-circle" size={13} color={colors.danger} />
      <Text style={[styles.tagText, { color: colors.danger }]} numberOfLines={4}>
        Watch first: {parts.map(label).join(', ')}
      </Text>
    </View>
  );
}

/** Reminder that episodes of other shows come before this one. Tapping one opens it. */
export function WatchFirst({
  parts,
  title = 'Watch first, to follow the crossover',
}: {
  parts: CrossoverPart[];
  title?: string;
}) {
  if (parts.length === 0) return null;
  return (
    <View style={styles.first}>
      <View style={styles.tag}>
        <Ionicons name="alert-circle" size={16} color={colors.danger} />
        <Text style={styles.firstTitle}>{title}</Text>
      </View>
      {parts.map((p) => (
        <Link key={p.episode.id} href={`/episode/${p.episode.id}`} asChild>
          <Pressable style={styles.firstRow}>
            <Text style={styles.firstText} numberOfLines={2}>
              {label(p)}
              <Text style={{ color: colors.muted, fontWeight: '400' }}> · {p.episode.name}</Text>
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

/** Every part of a crossover in watching order, on the page of any episode that belongs to it. */
export function CrossoverCard({ show, episode }: { show: Show; episode: Episode }) {
  const { data: parts } = useAsync(() => getCrossover(show, episode), [show.id, episode.id]);
  const { isWatched } = useTracker();
  if (!parts) return null;
  return (
    <View style={styles.card}>
      <View style={styles.tag}>
        <Ionicons name="git-compare-outline" size={18} color={colors.accent} />
        <Text style={styles.title}>Crossover episode</Text>
      </View>
      <Text style={styles.meta}>The story runs across these episodes. Watch them in this order:</Text>
      {parts.map((p, i) => {
        const here = p.episode.id === episode.id;
        const row = (
          <Pressable style={StyleSheet.flatten([styles.row, here && styles.here])} disabled={here}>
            <Text style={styles.number}>{i + 1}</Text>
            <Poster image={p.show.image} width={40} />
            <View style={{ flex: 1 }}>
              <Text style={styles.show}>{p.show.name}</Text>
              <Text style={styles.meta}>
                {epCode(p.episode)} · {p.episode.name}
              </Text>
              <Text style={styles.meta}>{here ? "You're here" : formatEpDate(p.episode)}</Text>
            </View>
            {isWatched(p.episode.id) && <Ionicons name="checkmark-circle" size={20} color={colors.accent} />}
            {!here && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
          </Pressable>
        );
        return here ? (
          <View key={p.episode.id}>{row}</View>
        ) : (
          <Link key={p.episode.id} href={`/episode/${p.episode.id}`} asChild>
            {row}
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  first: { gap: 4, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.cardAlt },
  firstTitle: { color: colors.danger, fontWeight: '800', fontSize: 13, flexShrink: 1 },
  firstRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  firstText: { flex: 1, color: colors.text, fontWeight: '700', fontSize: 14 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tagText: { color: colors.accent, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  card: { padding: 14, gap: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.card },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: radius.md },
  here: { backgroundColor: colors.cardAlt },
  number: { color: colors.accent, fontWeight: '900', fontSize: 15, width: 14, textAlign: 'center' },
  show: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 13 },
});
