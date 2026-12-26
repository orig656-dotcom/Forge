import { Capacitor } from '@capacitor/core';

/**
 * Native (Capacitor) platform helpers.
 * Safe on the web: Capacitor.isNativePlatform() returns false outside a
 * native shell, so these never throw in the browser or PWA.
 */

/** True when running inside the native iOS (or Android) Capacitor shell. */
export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** True when running inside the native iOS app. */
export function isIOS(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

/** 'ios' | 'android' | 'web' — 'web' when not in a native shell. */
export function getPlatform(): 'ios' | 'android' | 'web' {
  try {
    const platform = Capacitor.getPlatform();
    return platform === 'ios' || platform === 'android' ? platform : 'web';
  } catch {
    return 'web';
  }
}
