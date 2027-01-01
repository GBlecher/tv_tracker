import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useInstall } from '@/components/InstallInvite';
import { Row, RowGroup } from '@/components/Rows';
import { PosterCard, ProgressBar } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { ask } from '@/lib/dialogs';
import { shareApp } from '@/lib/install';
import { useMyShows } from '@/lib/useMyShows';
import { splitMinutes } from '@/lib/utils';
import { useSync } from '@/store/sync';
import { useTracker } from '@/store/tracker';

export default function ProfileScreen() {
  const { stats } = useTracker();
  const { session, email, status, signOut } = useSync();
  const { progress } = useMyShows();
  const [showsOpen, setShowsOpen] = useState(false);
  const install = useInstall();
  const [shared, setShared] = useState(false);
  const time = splitMinutes(stats.minutes);
  const sorted = [...progress].sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
  const completed = progress.filter((p) => p.aired.length > 0 && p.watchedCount === p.aired.length).length;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <RowGroup>
        <Row
          icon={session ? 'person-circle-outline' : 'log-in-outline'}
          label={session ? (email ?? 'My account') : 'Sign in or create an account'}
          detail={
            session
              ? status === 'error'
                ? 'Sync problem, tap to see'
                : status === 'syncing'
                  ? 'Syncing…'
                  : 'Synced. Account and password'
              : 'Keep your shows safe and on all your devices'
          }
          onPress={() => router.push('/account')}
          opens
        />
      </RowGroup>

      <View style={styles.timeCard}>
        <Text style={styles.timeLabel}>TV TIME</Text>
        <View style={styles.timeRow}>
          <TimeUnit value={time.months} label="months" />
          <TimeUnit value={time.days} label="days" />
          <TimeUnit value={time.hours} label="hours" />
        </View>
      </View>

      <View style={styles.statsRow}>
        <Stat value={stats.episodes} label="Episodes watched" />
        <Stat value={stats.shows} label="Shows" />
        <Stat value={completed} label="Caught up" />
      </View>

      <Pressable
        style={styles.showsHeader}
        onPress={() => setShowsOpen((o) => !o)}
        role="button"
        aria-expanded={showsOpen}>
        <Ionicons name={showsOpen ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.muted} />
        <Text style={styles.showsTitle}>My shows</Text>
        <Text style={styles.showsCount}>{stats.shows}</Text>
      </Pressable>
      {!showsOpen ? null : sorted.length === 0 ? (
        <Text style={[styles.muted, { paddingHorizontal: 16 }]}>Shows you add will appear here.</Text>
      ) : (
        <View style={styles.grid}>
          {sorted.map((p) => (
            <View key={p.show.id} style={{ width: 104 }}>
              <PosterCard
                id={p.show.id}
                name={p.show.name}
                image={p.show.image}
                width={104}
                subtitle={`${p.watchedCount}/${p.aired.length} watched`}
              />
              <ProgressBar
                value={p.aired.length ? p.watchedCount / p.aired.length : 0}
                style={{ marginTop: 4 }}
              />
            </View>
          ))}
        </View>
      )}

      <RowGroup title="Settings">
        <Row
          icon="sparkles-outline"
          label="My experience"
          detail="Streaming services, hidden suggestions, notifications"
          onPress={() => router.push('/experience')}
          opens
        />
        <Row icon="save-outline" label="Backup" detail="Save your data to a file, or restore it" onPress={() => router.push('/backup')} opens />
      </RowGroup>

      {Platform.OS === 'web' && (
        <RowGroup title="App">
          {install && <Row icon="download-outline" label="Download as a web app" onPress={install} />}
          <Row
            icon={shared ? 'checkmark' : 'share-social-outline'}
            label={shared ? 'Link copied' : 'Share TV Tracker'}
            onPress={() => shareApp().then((how) => setShared(how === 'copied'), () => {})}
          />
          {/* The installed app has no reload button of its own. */}
          <Row
            icon="refresh"
            label="Refresh app"
            detail="Get the latest version and episode info"
            onPress={() => window.location.reload()}
          />
        </RowGroup>
      )}

      <View style={styles.about}>
        <Text style={[styles.muted, { textAlign: 'center' }]}>
          Show data from{' '}
          <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync('https://www.tvmaze.com')}>
            TVmaze
          </Text>{' '}
          · Bios from{' '}
          <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync('https://www.wikipedia.org')}>
            Wikipedia
          </Text>
        </Text>
        {/* TMDB asks for its logo and this exact notice. */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="TMDB"
          style={styles.tmdb}
          onPress={() => WebBrowser.openBrowserAsync('https://www.themoviedb.org')}>
          <Image source={{ uri: TMDB_LOGO }} style={styles.tmdbLogo} contentFit="contain" />
          <Text style={[styles.muted, { textAlign: 'center' }]}>
            Movies: This product uses the TMDB API but is not endorsed or certified by TMDB. Where to watch movies: JustWatch.
          </Text>
        </Pressable>
      </View>

      <RowGroup title="Leave or start over">
        {session && (
          <Row
            icon="log-out-outline"
            label="Sign out"
            detail="What is on this device stays"
            onPress={async () => {
              if (await ask('Sign out?', 'Your shows and movies stay on this device and in your account.', 'Sign out')) await signOut();
            }}
          />
        )}
        <Row icon="trash-outline" label="Reset data" detail="Erase your shows, episodes and movies" onPress={() => router.push('/reset')} opens danger />
        {session && (
          <Row
            icon="person-remove-outline"
            label="Delete account"
            detail="Erase your account and everything saved in it"
            onPress={() => router.push('/delete-account')}
            opens
            danger
          />
        )}
      </RowGroup>
    </ScrollView>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={styles.timeValue}>{value}</Text>
      <Text style={styles.timeUnit}>{label}</Text>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value.toLocaleString()}</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

const TMDB_LOGO =
  'https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg';

const styles = StyleSheet.create({
  about: { gap: 12, paddingHorizontal: 24, marginTop: 28 },
  tmdb: { alignItems: 'center', gap: 6 },
  tmdbLogo: { width: 90, height: 14 },
  timeCard: {
    margin: 16,
    padding: 20,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    gap: 12,
  },
  showsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    margin: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  showsTitle: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 17 },
  showsCount: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  timeLabel: { color: colors.onAccent, fontWeight: '900', letterSpacing: 2 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' },
  timeValue: { color: colors.onAccent, fontSize: 40, fontWeight: '900' },
  timeUnit: { color: colors.onAccent, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  stat: { flex: 1, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card, gap: 4 },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '900' },
  muted: { color: colors.muted, fontSize: 12 },
  link: { color: colors.accent, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingHorizontal: 16 },
});
