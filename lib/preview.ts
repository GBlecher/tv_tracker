import { Platform } from 'react-native';

/**
 * Whether this is a Render preview of an update ("…-pr-15.onrender.com") and not the real app. Previews
 * load a copy of the user's shows and never save anything back to their account.
 */
export const isPreview =
  Platform.OS === 'web' && typeof window !== 'undefined' && /-pr-\d+\.onrender\.com$/.test(window.location.hostname);
