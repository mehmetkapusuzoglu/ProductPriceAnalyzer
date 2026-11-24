import { Platform, Vibration } from 'react-native';

/**
 * Lightweight haptics without a native module.
 * iOS Vibration API is limited; Android gets short patterns.
 */
export function hapticLight(): void {
  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate(12);
    } else {
      Vibration.vibrate(1);
    }
  } catch {
    // ignore
  }
}

/** Short tick for segmented controls / chips. */
export function hapticSelection(): void {
  hapticLight();
}

export function hapticSuccess(): void {
  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 18, 40, 18]);
    } else {
      Vibration.vibrate(10);
    }
  } catch {
    // ignore
  }
}

export function hapticWarning(): void {
  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 30, 40, 30]);
    } else {
      Vibration.vibrate(20);
    }
  } catch {
    // ignore
  }
}
