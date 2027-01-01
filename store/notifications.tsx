import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { installWay, isInstalled } from '@/lib/install';
import { isPreview } from '@/lib/preview';
import { supabase } from '@/lib/supabase';
import { onWebPushOpen, subscribeWebPush, unsubscribeWebPush, webPushProblem } from '@/lib/webPush';
import { useSync } from '@/store/sync';
import { useTracker } from '@/store/tracker';

const ENABLED_KEY = 'tvtracker:notifications:enabled:v1';
const DEVICE_ID_KEY = 'tvtracker:notifications:device-id:v1';
// The system's question was shown. It is never shown by itself a second time.
const ASKED_KEY = 'tvtracker:notifications:asked:v1';
// Allowed, but the server doesn't know this device yet.
const WANTED_KEY = 'tvtracker:notifications:wanted:v1';
const isWeb = Platform.OS === 'web';

type NotificationStatus = 'loading' | 'disabled' | 'enabled' | 'unsupported';

interface NotificationValue {
  enabled: boolean;
  status: NotificationStatus;
  busy: boolean;
  /** What went wrong, or why notifications aren't available here. */
  error: string | null;
  /** Allowed in the system, and waiting for an account or a first show. */
  waiting: boolean;
  /** Shows the system's own question, once ever. Call it straight from a tap: iPhones ignore it otherwise. */
  askOnce: () => void;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  /** Turns them off here only, for when the server has already dropped this device. */
  forget: () => Promise<void>;
  sendTest: () => Promise<boolean>;
}

const NotificationContext = createContext<NotificationValue | null>(null);
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

if (!isWeb) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Opens the page a notification points to. */
function openPath(path: unknown) {
  if (typeof path === 'string' && (path === '/' || path === '/calendar' || /^\/(episode|show|movie)\/\d+$/.test(path))) router.navigate(path as Href);
}

async function getDeviceId() {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = Crypto.randomUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

async function callServer(action: 'config' | 'sync' | 'test' | 'disable', extra: Record<string, unknown> = {}) {
  if (!supabase) throw new Error('Cloud sync is not set up, and notifications need it.');
  const { data: current } = await supabase.auth.getSession();
  if (!current.session) {
    // Lets people without an account use notifications, if the project allows it.
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw new Error('Sign in under Profile, Account first, then turn on notifications.');
  }
  const { data, error } = await supabase.functions.invoke('notification-device', {
    body: { action, deviceId: await getDeviceId(), ...extra },
  });
  if (error) {
    // The function explains itself in the response body; without one, it couldn't be reached.
    const context = (error as { context?: unknown }).context;
    const detail = context instanceof Response ? await context.json().catch(() => null) : null;
    throw new Error(detail?.error ?? 'The notification server could not be reached. It may not be set up yet.');
  }
  return data as { vapidPublicKey?: string };
}

/** Where this phone or browser receives notifications. */
async function pushAddress() {
  const config = await callServer('config');
  if (isWeb) return { webPush: await subscribeWebPush(config.vapidPublicKey!) };
  if (!Device.isDevice) throw new Error('Notifications need a real phone, not a simulator.');
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('This build has no EAS project ID, which app notifications need.');
  return { pushToken: (await Notifications.getExpoPushTokenAsync({ projectId })).data };
}

async function askPermission() {
  // Must come first after the tap: iPhones ignore the question otherwise.
  if (isWeb) return (await Notification.requestPermission()) === 'granted';
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('episodes', {
      name: 'Episode alerts',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { data, ready } = useTracker();
  const [status, setStatus] = useState<NotificationStatus>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const enabled = status === 'enabled';
  const { session } = useSync();
  const userId = session?.user.id ?? null;
  const hasShows = Object.keys(data.shows).length > 0;

  const sync = useCallback(async () => {
    await callServer('sync', {
      ...(await pushAddress()),
      platform: Platform.OS,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      shows: Object.values(data.shows).map(({ id, name, addedAt }) => ({ id, name, addedAt })),
      // Started ones too: those aren't news any more.
      watchedEpisodeIds: [...Object.keys(data.watched), ...Object.keys(data.started).filter((id) => !data.started[Number(id)].off)].map(Number),
    });
  }, [data]);

  /** Runs a user action, showing progress and any problem. */
  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const enable = useCallback(async () => {
    await run(async () => {
      if (!(await askPermission()))
        throw new Error("Notifications are blocked. Allow them for TV Tracker in your phone's settings, then try again.");
      await sync();
      await AsyncStorage.setItem(ENABLED_KEY, 'true');
      await AsyncStorage.removeItem(WANTED_KEY);
      setWaiting(false);
      setStatus('enabled');
    });
  }, [run, sync]);

  const askOnce = useCallback(() => {
    if (!isWeb || webPushProblem() || Notification.permission !== 'default') return;
    try {
      if (localStorage.getItem(ASKED_KEY)) return;
      localStorage.setItem(ASKED_KEY, 'true');
    } catch {
      return; // It couldn't be remembered, and would ask every time.
    }
    Notification.requestPermission().then(
      (answer) => {
        if (answer !== 'granted') return;
        localStorage.setItem(WANTED_KEY, 'true');
        setWaiting(true);
      },
      () => {}
    );
  }, []);

  // The installed app asks when it is first opened. Chrome allows that right away, others from the first tap.
  useEffect(() => {
    if (!isWeb || installWay() !== null || !isInstalled()) return;
    if ('onbeforeinstallprompt' in window) {
      const t = setTimeout(askOnce, 1000);
      return () => clearTimeout(t);
    }
    window.addEventListener('click', askOnce, { capture: true, once: true });
    return () => window.removeEventListener('click', askOnce, { capture: true });
  }, [askOnce]);

  // Once allowed, turn them on without another question: when signed in, or with a first show if the project
  // lets people without an account in. Not on previews, or the same news would arrive twice.
  useEffect(() => {
    if (!waiting || isPreview || !ready || status !== 'disabled' || (!userId && !hasShows)) return;
    let current = true;
    sync().then(
      async () => {
        await AsyncStorage.setItem(ENABLED_KEY, 'true');
        await AsyncStorage.removeItem(WANTED_KEY);
        if (!current) return;
        setWaiting(false);
        setStatus('enabled');
      },
      () => {} // Tried again after signing in, and when the app is opened again.
    );
    return () => {
      current = false;
    };
    // `sync` changes with every episode, and that is no reason to try again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, ready, status, userId, hasShows]);


  const disable = useCallback(async () => {
    await run(async () => {
      await callServer('disable');
      if (isWeb) await unsubscribeWebPush();
      await AsyncStorage.multiRemove([ENABLED_KEY, WANTED_KEY]);
      setWaiting(false);
      setStatus('disabled');
    });
  }, [run]);

  const forget = useCallback(async () => {
    await AsyncStorage.multiRemove([ENABLED_KEY, WANTED_KEY]);
    setWaiting(false);
    setStatus((s) => (s === 'unsupported' ? s : 'disabled'));
    if (isWeb) await unsubscribeWebPush().catch(() => {});
  }, []);

  const sendTest = useCallback(
    () =>
      run(async () => {
        await sync();
        await callServer('test');
      }),
    [run, sync]
  );

  useEffect(() => {
    const problem = webPushProblem();
    if (problem) {
      setStatus('unsupported');
      setError(problem);
      return;
    }
    AsyncStorage.getItem(ENABLED_KEY)
      .then((value) => setStatus(value === 'true' ? 'enabled' : 'disabled'))
      .catch(() => setStatus('disabled'));
    AsyncStorage.getItem(WANTED_KEY).then(
      (value) => setWaiting(value === 'true' && (!isWeb || Notification.permission === 'granted')),
      () => {}
    );
  }, []);

  // Keep the server's copy of followed shows and watched episodes current.
  useEffect(() => {
    if (!enabled || !ready) return;
    const timer = setTimeout(() => {
      sync().then(
        () => setError(null),
        (e) => setError(messageOf(e))
      );
    }, 2000);
    return () => clearTimeout(timer);
  }, [enabled, ready, sync]);

  useEffect(() => {
    if (isWeb) return onWebPushOpen(openPath);
    const open = (response: Notifications.NotificationResponse) => {
      openPath(response.notification.request.content.data?.path);
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync().then((r) => r && open(r), () => {});
    return () => subscription.remove();
  }, []);

  const value = useMemo<NotificationValue>(
    () => ({ enabled, status, busy, error, waiting, askOnce, enable, disable, forget, sendTest }),
    [enabled, status, busy, error, waiting, askOnce, enable, disable, forget, sendTest]
  );
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used inside NotificationProvider');
  return context;
}
