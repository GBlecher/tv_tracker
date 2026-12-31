import { Platform } from 'react-native';

/** Why notifications can't be used in this browser, or null when they can. */
export function webPushProblem(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return null;
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    ? 'On iPhone and iPad, notifications only work from the Home Screen: in Safari tap Share, then Add to Home Screen, and open TV Tracker from there.'
    : "This browser doesn't support notifications.";
}

const worker = async () => {
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
};

const toBytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** This browser's push address, creating it when needed. */
export async function subscribeWebPush(publicKey: string): Promise<PushSubscriptionJSON> {
  const registration = await worker();
  const key = toBytes(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  const usedKey = subscription?.options.applicationServerKey;
  if (subscription && usedKey && String(new Uint8Array(usedKey)) !== String(key)) {
    // Made with keys the server no longer has.
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint, keys };
}

export async function unsubscribeWebPush() {
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
}

/** Calls back with the page to show when a notification is tapped while the app is already open. */
export function onWebPushOpen(open: (path: string) => void) {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
  const listener = (event: MessageEvent) => {
    if (event.data?.type === 'tvtracker-open' && typeof event.data.path === 'string') open(event.data.path);
  };
  navigator.serviceWorker.addEventListener('message', listener);
  return () => navigator.serviceWorker.removeEventListener('message', listener);
}
