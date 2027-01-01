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

const KEY = 'tvtracker:install-asked:v1';
export const APP_URL = 'https://tv-tracker-r2b5.onrender.com';
const onWeb = Platform.OS === 'web' && typeof window !== 'undefined';
const agent = () => navigator.userAgent;
const isIPad = () => /Macintosh/.test(agent()) && navigator.maxTouchPoints > 1;

/**
 * How this browser installs web apps:
 * - prompt: a button can open the browser's own install window
 * - ios, ios-other: by hand, from the Share menu (Safari, or another browser on an iPhone or iPad)
 * - mac: by hand, Safari's File menu
 * - menu: by hand, from the browser's menu (Firefox on Android)
 * - inapp, inapp-ios: a page inside another app, such as Instagram, which can't install anything
 */
export type InstallWay = 'prompt' | 'ios' | 'ios-other' | 'mac' | 'menu' | 'inapp' | 'inapp-ios';

/** Opened from its icon, rather than in a browser. */
export const isInstalled = () =>
  onWeb && (window.matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone);

/** null when already installed, or when this browser can't do it. */
export function installWay(): InstallWay | null {
  if (!onWeb || isInstalled()) return null;
  const ua = agent();
  const ios = /iPhone|iPad|iPod/.test(ua) || isIPad();
  if (/FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly|; wv\)/.test(ua)) return ios ? 'inapp-ios' : 'inapp';
  if (ios) return /CriOS|FxiOS|EdgiOS|OPT\/|DuckDuckGo/.test(ua) ? 'ios-other' : 'ios';
  if (window.installPrompt || 'onbeforeinstallprompt' in window) return 'prompt';
  if (/Android/.test(ua)) return 'menu';
  const safari = ua.match(/Version\/(\d+).*Safari/);
  return /Macintosh/.test(ua) && safari && Number(safari[1]) >= 17 ? 'mac' : null;
}
export const deviceName = () =>
  !onWeb ? 'device' : isIPad() || /iPad/.test(agent()) ? 'iPad' : /iPhone/.test(agent()) ? 'iPhone' : /Android/.test(agent()) ? 'phone' : 'computer';
export const shareIsOnTop = () => isIPad() || /iPad/.test(agent());

export const canPrompt = () => onWeb && !!window.installPrompt;
/** Opens the browser's install window. Resolves whether the user agreed. */
export async function promptInstall() {
  const event = window.installPrompt;
  if (!event) return false;
  window.installPrompt = null; // It works only once.
  return (await event.prompt()).outcome === 'accepted';
}

/** Whether to ask by itself: once, on a first visit that isn't from a button in an email. */
export async function shouldAsk() {
  if (!installWay() || window.location.hash) return false;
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
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Private mode.
  }
}

/** Opens this page in Chrome from inside another Android app. */
export const openInChrome = () => {
  window.location.href = `intent://${window.location.host}${window.location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(window.location.href)};end`;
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
