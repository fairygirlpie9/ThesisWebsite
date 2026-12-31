/**
 * Safe browser Vibration API helper for supported mobile/tablet devices.
 * Silently no-ops on desktop browsers and iOS Safari where vibrate is unavailable.
 */
export function triggerDeviceHaptic(pattern: number | number[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
