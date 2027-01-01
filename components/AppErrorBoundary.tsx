import { ErrorBoundary as DefaultErrorBoundary, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors } from '@/constants/theme';

const RELOADED_KEY = 'tvtracker:auto-reloaded-at';
/** A second failure this soon means reloading doesn't help, so don't keep looping. */
const RETRY_AFTER = 60 * 1000;

/**
 * Each page is a separate file, replaced with every update. An app that was open during an update asks
 * for a file that is gone, which fails with one of these. Loading the new version fixes it.
 */
const isMissingPage = (error: Error) =>
  /requiring unknown module|unexpected token '?<|loading (module|chunk|css chunk) .*failed|dynamically imported module/i.test(
    error.message
  );

/** True at most once per RETRY_AFTER; false when the browser can't remember it, to be safe. */
function claimReload() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY)) < RETRY_AFTER) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** Reloads the web app by itself after an update; other errors get the usual error screen. */
export function AppErrorBoundary(props: ErrorBoundaryProps) {
  if (Platform.OS === 'web' && isMissingPage(props.error)) return <ReloadForUpdate />;
  return <DefaultErrorBoundary {...props} />;
}

function ReloadForUpdate() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Offline, a reload would replace the app with the browser's own error page.
    if (navigator.onLine && claimReload()) window.location.reload();
    else setFailed(true);
  }, []);
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{failed ? "This page couldn't be loaded" : 'Updating TV Tracker…'}</Text>
      {failed && (
        <>
          <Text style={styles.message}>Check your connection, then refresh. Your shows are saved.</Text>
          <Button title="Refresh app" icon="refresh" onPress={() => window.location.reload()} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: colors.bg },
  title: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  message: { color: colors.muted, fontSize: 14, textAlign: 'center' },
});
