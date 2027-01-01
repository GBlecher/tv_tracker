import { Platform } from 'react-native';

const CODE = /^\D{0,3}(\d{6,10})\D{0,3}$/;
/** The code in a piece of text, if that is all there is (a space or two in between is fine). */
export const asCode = (text: string) => text.replace(/[\s-]/g, '').match(CODE)?.[1] ?? null;

const clipboard = () =>
  Platform.OS === 'web' && typeof navigator !== 'undefined' && !!navigator.clipboard?.readText ? navigator.clipboard : null;

export const canPaste = () => !!clipboard();
/** Reads the clipboard. The browser may ask for permission the first time. */
export async function pasteCode() {
  const text = await clipboard()!.readText();
  // Copied together with the words around it, as in the email's subject.
  return asCode(text) ?? text.match(/(?:^|\D)(\d{6,10})(?!\d)/)?.[1] ?? null;
}
/** The same without asking: only where the browser already allows it, and only for a bare code. */
export async function copiedCode() {
  try {
    const allowed = await navigator.permissions.query({
      name: 'clipboard-read' as PermissionName,
    });
    if (allowed.state !== 'granted' || !clipboard()) return null;
    return asCode(await clipboard()!.readText());
  } catch {
    return null;
  }
}

export type CodePurpose = 'signin' | 'password';

/**
 * The button in the emails opens /account#signin=CODE&email=ADDRESS, or #reset= for a new password. The part
 * after # stays in the browser. It is only filled in, never sent by itself, so that email scanners opening
 * the link can't use it up.
 */
export function takeCodeLink(): { purpose: CodePurpose; code: string; email: string } | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.hash.slice(1).replace(/\+/g, '%2B'));
  const signin = asCode(params.get('signin') ?? '');
  const code = signin ?? asCode(params.get('reset') ?? '');
  if (!code) return null;
  window.history.replaceState(window.history.state, '', window.location.pathname);
  return { purpose: signin ? 'signin' : 'password', code, email: params.get('email') ?? '' };
}
