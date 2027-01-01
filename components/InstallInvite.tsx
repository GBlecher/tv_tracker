import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import {
  canPrompt,
  deviceName,
  installWay,
  openInChrome,
  promptInstall,
  rememberAsked,
  shareIsOnTop,
  shouldAsk,
  type InstallWay,
} from '@/lib/install';
import { useNotifications } from '@/store/notifications';

/** Chrome allows installing after half a minute and a tap. Longer than this, and it won't come. */
const MAX_WAIT = 40;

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

type Stage = 'ask' | 'waiting' | 'steps' | 'done';

function Invite({ way, onClose, onBrowser }: { way: InstallWay; onClose: () => void; onBrowser: () => void }) {
  const [stage, setStage] = useState<Stage>('ask');
  const [ready, setReady] = useState(canPrompt);
  const [waited, setWaited] = useState(0);
  const device = deviceName();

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
  useEffect(() => {
    if (stage !== 'waiting' || ready) return;
    const t = setInterval(() => setWaited((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stage, ready]);
  useEffect(() => {
    if (stage === 'waiting' && !ready && waited >= MAX_WAIT) setStage('steps');
  }, [stage, ready, waited]);

  const install = async () => {
    if (way !== 'prompt') return setStage('steps');
    if (!canPrompt()) return setStage('waiting');
    const agreed = await promptInstall();
    setReady(false);
    setStage(agreed ? 'done' : 'ask');
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image source={{ uri: '/icon-192.png' }} style={styles.icon} />
      {stage === 'ask' && (
        <>
          <Text role="heading" style={styles.title}>
            Welcome to TV Tracker
          </Text>
          <Text style={styles.text}>Keep track of the shows and movies you watch. How would you like to use it?</Text>
          <View style={styles.buttons}>
            <Button title={`Put it on my ${device}`} icon="download-outline" onPress={install} style={styles.big} />
            <Text style={styles.small}>Free, and no app store needed. You get an icon to tap, like any other app.</Text>
            <Button title="Continue in the browser" icon="globe-outline" variant="secondary" onPress={onBrowser} style={styles.big} />
          </View>
        </>
      )}
      {stage === 'waiting' && (
        <>
          <Text role="heading" style={styles.title}>
            {ready ? 'Ready!' : 'Getting it ready…'}
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {ready ? 'Tap the button, then tap Install in the window that opens.' : 'This can take half a minute. You don’t need to do anything.'}
          </Text>
          <View style={styles.buttons}>
            {ready ? (
              <Button title="Install now" icon="download-outline" onPress={install} style={styles.big} />
            ) : (
              <ActivityIndicator size="large" color={colors.accent} style={{ marginVertical: 12 }} />
            )}
            <Button title="Continue in the browser" variant="secondary" onPress={onBrowser} style={styles.big} />
          </View>
        </>
      )}
      {stage === 'steps' && <Steps way={way} device={device} onClose={onBrowser} />}
      {stage === 'done' && (
        <>
          <Text role="heading" style={styles.title}>
            All done
          </Text>
          <Text style={styles.text}>
            {device === 'computer'
              ? 'TV Tracker is now one of your apps.'
              : `TV Tracker is being added to your ${device}. Look for this icon on your home screen or among your apps, and open it from there.`}
          </Text>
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
  { icon: 'checkmark-circle-outline', text: 'Tap “Add” at the top.' },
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
    case 'inapp':
    case 'inapp-ios':
      return [
        { icon: 'ellipsis-horizontal', text: 'Tap the three dots in the corner of the screen.' },
        { icon: 'open-outline', text: 'Tap “Open in browser” (or Chrome or Safari).' },
        { icon: 'download-outline', text: 'You’ll be asked again there, and then it works.' },
      ];
    default:
      return [
        { icon: 'ellipsis-vertical', text: 'Open your browser’s menu: three dots or three lines, in a corner of the screen.' },
        { icon: 'download-outline', text: 'Tap “Install app” or “Add to Home screen”.' },
        { icon: 'checkmark-circle-outline', text: 'Tap Install or Add.' },
      ];
  }
}

function Steps({ way, device, onClose }: { way: InstallWay; device: string; onClose: () => void }) {
  const inApp = way === 'inapp' || way === 'inapp-ios';
  return (
    <>
      <Text role="heading" style={styles.title}>
        {inApp ? 'First, open it in your browser' : `Put it on your ${device}`}
      </Text>
      {way === 'inapp' && <Button title="Open in Chrome" icon="open-outline" onPress={openInChrome} style={styles.wide} />}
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
      {way === 'prompt' && <Text style={styles.small}>Already installed it? Then open it from your home screen.</Text>}
      {(way === 'ios' || way === 'ios-other' || way === 'menu') && (
        <Text style={styles.small}>After that, close this page and open TV Tracker with its new icon.</Text>
      )}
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
  small: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 420, marginBottom: 8 },
  buttons: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginHorizontal: 'auto', gap: 12, marginTop: 14 },
  big: { paddingVertical: 16 },
  wide: { alignSelf: 'stretch', paddingVertical: 16, maxWidth: 420, width: '100%', marginHorizontal: 'auto' },
  steps: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginHorizontal: 'auto', gap: 10, marginTop: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  number: { color: colors.accent, fontSize: 20, fontWeight: '900', width: 18, textAlign: 'center' },
  stepIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardAlt },
  stepText: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 22 },
});
