import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function hapticLight() {
  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
  if (canVibrate()) navigator.vibrate(8);
}

export function hapticMedium() {
  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    return;
  }
  if (canVibrate()) navigator.vibrate(14);
}

export function hapticSuccess() {
  if (Capacitor.isNativePlatform()) {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    return;
  }
  if (canVibrate()) navigator.vibrate([10, 28, 12]);
}

export function hapticWarning() {
  if (Capacitor.isNativePlatform()) {
    void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    return;
  }
  if (canVibrate()) navigator.vibrate([16, 20, 16]);
}
