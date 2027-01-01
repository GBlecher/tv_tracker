import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { exportBackup, pickBackup } from '@/lib/backup';
import { ask, notify } from '@/lib/dialogs';
import { useMovies } from '@/store/movies';
import { useTracker } from '@/store/tracker';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function BackupScreen() {
  const { data, stats, mergeIn } = useTracker();
  const { data: movieData, movies, mergeIn: mergeMovies } = useMovies();

  const doExport = async () => {
    try {
      await exportBackup(data, movieData);
    } catch (e) {
      notify('Backup failed', errMsg(e));
    }
  };

  const doImport = async () => {
    try {
      const backup = await pickBackup();
      if (!backup) return;
      const shows = Object.keys(backup.data.shows).length;
      const eps = Object.keys(backup.data.watched).length;
      const films = Object.values(backup.movies).filter((m) => !m.removed).length;
      const ok = await ask(
        'Restore backup?',
        `This backup has ${shows} shows, ${eps} watched episodes and ${films} movies. They will be combined with what's already on this device.`,
        'Restore'
      );
      if (!ok) return;
      mergeIn(backup.data);
      mergeMovies(backup.movies);
      notify('Backup restored', 'Your shows, watched episodes and movies have been restored.');
    } catch (e) {
      notify('Restore failed', errMsg(e));
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <View style={styles.card}>
        <Text style={styles.muted}>
          Save a backup file ({stats.shows} shows, {stats.episodes} watched episodes, {movies.length} movies) and open it on
          another device to copy your data over — no account needed.
        </Text>
        <Button title="Save backup file" icon="download-outline" onPress={doExport} />
        <Button title="Restore from backup" icon="folder-open-outline" variant="secondary" onPress={doImport} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingVertical: 16, paddingBottom: 40 },
  card: { marginHorizontal: 16, padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: colors.card },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
