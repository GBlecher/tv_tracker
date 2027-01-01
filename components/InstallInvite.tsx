import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import {
  canPrompt,
  installWay,
  isChrome,
  openInChrome,
  openInSafari,
  promptInstall,
  rememberAsked,
  shareIsOnTop,
  shouldAsk,
  type InstallWay,
} from '@/lib/install';
import { useNotifications } from '@/store/notifications';

/** The browser nearly always offers it at once; Chrome can hold it back for the first half minute. */
const MAX_WAIT = 35;

const InstallContext = createContext<(() => void) | null>(null);
/** Opens the question again, or null when there is nothing to install. */
export const useInstall = () => useContext(InstallContext);

/** Asks first-time visitors whether to install the app or carry on in the browser. */
export function InstallProvider({ children }: { children: ReactNode }) {
  const [way, setWay] = useState<InstallWay | null>(null);
  const [open, setOpen] = useState(false);
  const { askOnce } = useNotifications();

  useEffect(() => {
    setWay(installWay());
    let here = true;
    shouldAsk().then((ask) => here && ask && setOpen(true));
    const installed = () => rememberAsked();
    window.addEventListener?.('appinstalled', installed);
    return () => {
      here = false;
      window.removeEventListener?.('appinstalled', installed);
    };
  }, []);

  const show = useMemo(() => (way ? () => setOpen(true) : null), [way]);
  const close = () => {
    rememberAsked();
    setOpen(false);
  };
  return (
    <InstallContext.Provider value={show}>
      {children}
      <Modal visible={open && !!way} animationType="fade" onRequestClose={close}>
        {way && <Invite
            way={way}
            onClose={close}
            onBrowser={() => {
              close();
              askOnce();
            }}
          />}
      </Modal>
    </InstallContext.Provider>
  );
}

type Stage = 'ask' | 'waiting' | 'steps' | 'done' | 'failed';

function Invite({ way, onClose, onBrowser }: { way: InstallWay; onClose: () => void; onBrowser: () => void }) {
  const [stage, setStage] = useState<Stage>('ask');
  const [ready, setReady] = useState(canPrompt);
  const [waited, setWaited] = useState(0);

  const download = async () => {
    if (way === 'chrome') return openInChrome();
    if (way !== 'prompt') return setStage('steps');
    if (!canPrompt()) return setStage('waiting');
    const answer = await promptInstall();
    if (answer) {
      setReady(false);
      setStage(answer === 'accepted' ? 'done' : 'ask');
    } else setStage('waiting'); // The tap was too long ago: show the button again.
  };

  useEffect(() => {
    const arrived = () => setReady(canPrompt());
    const installed = () => setStage('done');
    window.addEventListener('installready', arrived);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('installready', arrived);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  // Asked for before the browser was ready: carry on by itself when it is, while that tap still counts.
  const wantsIt = useRef(download);
  useEffect(() => {
    wantsIt.current = download;
  });
  useEffect(() => {
    if (stage === 'waiting' && ready && navigator.userActivation?.isActive) wantsIt.current();
  }, [stage, ready]);
  useEffect(() => {
    if (stage !== 'waiting' || ready) return;
    const t = setInterval(() => setWaited((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stage, ready]);
  useEffect(() => {
    if (stage === 'waiting' && !ready && waited >= MAX_WAIT) setStage('failed');
  }, [stage, ready, waited]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image source={{ uri: '/icon-192.png' }} style={styles.icon} />
      {stage === 'ask' && (
        <>
          <Text role="heading" style={styles.title}>
            Welcome to TV Tracker
          </Text>
          <Text style={styles.text}>Keep track of the shows and movies you watch.</Text>
          <View style={styles.buttons}>
            <Button title="Download as a web app" icon="download-outline" onPress={download} style={styles.big} />
            <Button title="Continue in the browser" icon="globe-outline" variant="secondary" onPress={onBrowser} style={styles.big} />
          </View>
        </>
      )}
      {stage === 'waiting' && (
        <>
          <Text role="heading" style={styles.title}>
            {ready ? 'Ready to download' : 'Preparing the download…'}
          </Text>
          <View style={styles.buttons}>
            {ready ? (
              <Button title="Download" icon="download-outline" onPress={download} style={styles.big} />
            ) : (
              <ActivityIndicator size="large" color={colors.accent} style={{ marginVertical: 12 }} />
            )}
            <Button title="Continue in the browser" variant="secondary" onPress={onBrowser} style={styles.big} />
          </View>
        </>
      )}
      {stage === 'steps' && <Steps way={way} onClose={onBrowser} />}
      {stage === 'failed' && (
        <>
          <Text role="heading" style={styles.title}>
            This window can’t download it
          </Text>
          <Text style={styles.text}>
            Private or incognito windows can’t download web apps. If you already have TV Tracker, open it with its icon.
          </Text>
          <View style={styles.buttons}>
            {/Android/.test(navigator.userAgent) && !isChrome() && (
              <Button title="Download with Chrome" icon="download-outline" onPress={openInChrome} style={styles.big} />
            )}
            <Button title="Continue in the browser" variant="secondary" onPress={onBrowser} style={styles.big} />
          </View>
        </>
      )}
      {stage === 'done' && (
        <>
          <Text role="heading" style={styles.title}>
            Downloading
          </Text>
          <Text style={styles.text}>In a moment you’ll find TV Tracker among your apps, with this icon. Open it from there.</Text>
          <View style={styles.buttons}>
            <Button title="Stay in the browser for now" variant="secondary" onPress={onClose} style={styles.big} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

type Icon = keyof typeof Ionicons.glyphMap;
const ADD: { icon: Icon; text: string }[] = [
  { icon: 'add-circle-outline', text: 'Scroll down and tap “Add to Home Screen”.' },
  { icon: 'checkmark-circle-outline', text: 'Leave “Open as Web App” on if you see it, and tap “Add”.' },
];

function stepsFor(way: InstallWay): { icon: Icon; text: string }[] {
  switch (way) {
    case 'ios':
      return [
        {
          icon: 'share-outline',
          text: shareIsOnTop()
            ? 'Tap the Share button at the top of the screen.'
            : 'Tap the Share button at the bottom of the screen. Don’t see it? Tap the three dots first, then Share.',
        },
        ...ADD,
      ];
    case 'ios-other':
      return [{ icon: 'share-outline', text: 'Tap the Share button, next to the address at the top or in the menu.' }, ...ADD];
    case 'mac':
      return [
        { icon: 'menu-outline', text: 'In the menu at the top of the screen, click File.' },
        { icon: 'add-circle-outline', text: 'Click “Add to Dock”, then Add.' },
      ];
    default:
      return [
        { icon: 'ellipsis-horizontal', text: 'Tap the three dots in the corner of the screen.' },
        { icon: 'open-outline', text: 'Tap “Open in browser” or “Open in Safari”, then download it there.' },
      ];
  }
}

/** For Apple's browsers, which don't let a page open their install window. */
function Steps({ way, onClose }: { way: InstallWay; onClose: () => void }) {
  return (
    <>
      <Text role="heading" style={styles.title}>
        {way === 'inapp-ios' ? 'First, open it in Safari' : 'Download as a web app'}
      </Text>
      <Text style={styles.text}>
        {way === 'inapp-ios'
          ? 'Web apps can’t be downloaded from inside another app.'
          : way === 'mac'
            ? 'Safari only lets you do this yourself:'
            : 'Apple only lets you do this yourself, in three taps:'}
      </Text>
      {way === 'inapp-ios' && <Button title="Open in Safari" icon="open-outline" onPress={openInSafari} style={styles.wide} />}
      <View style={styles.steps}>
        {stepsFor(way).map((s, i) => (
          <View key={s.text} style={styles.step}>
            <Text style={styles.number}>{i + 1}</Text>
            <View style={styles.stepIcon}>
              <Ionicons name={s.icon} size={26} color={colors.accent} />
            </View>
            <Text style={styles.stepText}>{s.text}</Text>
          </View>
        ))}
      </View>
      <View style={styles.buttons}>
        <Button title="Continue in the browser" variant="secondary" onPress={onClose} style={styles.big} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, paddingVertical: 40 },
  icon: { width: 88, height: 88, borderRadius: 20, marginBottom: 6 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  text: { color: colors.muted, fontSize: 17, lineHeight: 25, textAlign: 'center', maxWidth: 420 },
  buttons: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginHorizontal: 'auto', gap: 12, marginTop: 14 },
  big: { paddingVertical: 16 },
  wide: { alignSelf: 'stretch', paddingVertical: 16, maxWidth: 420, width: '100%', marginHorizontal: 'auto' },
  steps: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginHorizontal: 'auto', gap: 10, marginTop: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  number: { color: colors.accent, fontSize: 20, fontWeight: '900', width: 18, textAlign: 'center' },
  stepIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt },
  stepText: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 22 },
});
