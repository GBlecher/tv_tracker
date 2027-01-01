import { Platform } from 'react-native';

interface InstallPrompt extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
declare global {
  interface Window {
    /** Kept by the script in public/index.html: it can arrive before the app has loaded. */
    installPrompt?: InstallPrompt | null;
  }
}

/** Always asks, for trying it out. */
const ASK_HASH = '#install';
/** Someone who already tapped Download in another browser. */
const GO_HASH = '#download';
const KEY = 'tvtracker:install-asked:v1';
export const APP_URL = 'https://tv-tracker-r2b5.onrender.com';
const onWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const agent = () => navigator.userAgent;
const isIPad = () => /Macintosh/.test(agent()) && navigator.maxTouchPoints > 1;

/**
 * How this browser installs web apps:
 * - prompt: our button opens the browser's own install window
 * - chrome: this Android browser can't, or would only make a bookmark, so our button opens Chrome
 * - ios, ios-other: Apple has no button for it; only from the Share menu (Safari, or another browser)
 * - inapp-ios: a page inside another iPhone app, such as Instagram; has to be opened in Safari first
 * - mac: Safari on a Mac; only from its File menu
 */
export type InstallWay = 'prompt' | 'chrome' | 'ios' | 'ios-other' | 'inapp-ios' | 'mac';

export function isChrome() {
  const brands = (navigator as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  if (brands) return brands.some((b) => b.brand === 'Google Chrome');
  return /Chrome\//.test(agent()) && !/EdgA?\/|OPR\/|SamsungBrowser|Firefox|YaBrowser|DuckDuckGo|; wv\)/.test(agent());
}

/** Opened from its icon, rather than in a browser. */
export const isInstalled = () =>
  onWeb && (window.matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone);

/** null when already installed, or when this browser can't do it. */
export function installWay(): InstallWay | null {
  if (!onWeb || isInstalled()) return null;
  const ua = agent();
  const ios = /iPhone|iPad|iPod/.test(ua) || isIPad();
  const inApp = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly|; wv\)/.test(ua);
  if (ios) return inApp ? 'inapp-ios' : /CriOS|FxiOS|EdgiOS|OPT\/|DuckDuckGo/.test(ua) ? 'ios-other' : 'ios';
  const offers = 'onbeforeinstallprompt' in window;
  // On Android only Chrome and Samsung Internet install real apps. The others add a bookmark.
  if (/Android/.test(ua)) return offers && !inApp && (isChrome() || /SamsungBrowser/.test(ua)) ? 'prompt' : 'chrome';
  if (offers) return 'prompt';
  const safari = ua.match(/Version\/(\d+).*Safari/);
  return /Macintosh/.test(ua) && safari && Number(safari[1]) >= 17 ? 'mac' : null;
}
export const shareIsOnTop = () => isIPad() || /iPad/.test(agent());

export const canPrompt = () => onWeb && !!window.installPrompt;
/** Opens the browser's install window. null when the browser wants another tap first. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | null> {
  const event = window.installPrompt;
  if (!event) return null;
  window.installPrompt = null; // It works only once.
  try {
    return (await event.prompt()).outcome;
  } catch {
    window.installPrompt = event;
    return null;
  }
}

/** Whether to ask by itself: once, on a first visit that isn't from a button in an email. 'go': already asked for. */
export async function shouldAsk(): Promise<boolean | 'go'> {
  if (!installWay()) return false;
  if (window.location.hash === GO_HASH) return 'go';
  if (window.location.hash === ASK_HASH) return true;
  if (window.location.hash) return false;
  try {
    if (localStorage.getItem(KEY)) return false;
  } catch {
    return false; // It couldn't be remembered, and would ask every time.
  }
  try {
    const find = (navigator as { getInstalledRelatedApps?: () => Promise<unknown[]> }).getInstalledRelatedApps;
    if (find && (await find.call(navigator)).length > 0) return false;
  } catch {
    // Not known; asking once is fine.
  }
  return true;
}
export function rememberAsked() {
  if ([ASK_HASH, GO_HASH].includes(window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname);
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Private mode.
  }
}

/** Carries on in Chrome, which can install the app. Without Chrome, its page in the Play Store opens. */
export const openInChrome = () => {
  window.location.href = `intent://${window.location.host}${window.location.pathname}${GO_HASH}#Intent;scheme=https;package=com.android.chrome;end`;
};
/** From inside another iPhone app. */
export const openInSafari = () => {
  window.location.href = `x-safari-https://${window.location.host}${window.location.pathname}`;
};

/** Opens the phone's share window, or copies the link. Says which. */
export async function shareApp(): Promise<'shared' | 'copied' | 'cancelled'> {
  const data = { title: 'TV Tracker', text: 'Keep track of the shows and movies you watch:', url: APP_URL };
  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(APP_URL);
  return 'copied';
}
