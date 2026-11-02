/**
 * Haptic Feedback Service
 * Provides tactile vibration patterns for blind and visually impaired users
 * on Android and supported mobile devices.
 */

import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';

export class HapticService {
  static isAvailable() {
    return Capacitor.isNativePlatform() || (typeof navigator !== 'undefined' && 'vibrate' in navigator);
  }

  /**
   * Quick tactile tap for button activations and confirmations
   */
  static async lightImpact() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(25);
      }
    } catch {
      // Gracefully ignore on unsupported devices
    }
  }

  /**
   * Medium tactile click for state transitions and mode selection
   */
  static async mediumImpact() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Medium });
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(50);
      }
    } catch {
      // Gracefully ignore
    }
  }

  /**
   * Heavy tactile impulse for turn warnings and obstacle proximity alerts
   */
  static async heavyImpact() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Heavy });
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([100, 50, 100]);
      }
    } catch {
      // Gracefully ignore
    }
  }

  /**
   * Directional turn haptic patterns:
   * Left: 2 distinct pulses
   * Right: 3 distinct pulses
   * Straight: 1 steady pulse
   */
  static async triggerTurnPattern(direction) {
    try {
      if (Capacitor.isNativePlatform()) {
        if (direction === 'left') {
          await Haptics.impact({ style: ImpactStyle.Medium });
          setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 180);
        } else if (direction === 'right') {
          await Haptics.impact({ style: ImpactStyle.Light });
          setTimeout(() => Haptics.impact({ style: ImpactStyle.Medium }), 140);
          setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }), 280);
        } else {
          await Haptics.impact({ style: ImpactStyle.Light });
        }
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        if (direction === 'left') {
          navigator.vibrate([80, 80, 120]);
        } else if (direction === 'right') {
          navigator.vibrate([60, 60, 80, 60, 120]);
        } else {
          navigator.vibrate(80);
        }
      }
    } catch {
      // Gracefully ignore
    }
  }

  /**
   * Safety critical alert pattern for obstacle detection
   */
  static async triggerObstacleAlert() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Warning });
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
    } catch {
      // Gracefully ignore
    }
  }

  /**
   * Celebratory / confirmation pattern on arriving at destination
   */
  static async triggerArrivalSuccess() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([100, 50, 100, 50, 250]);
      }
    } catch {
      // Gracefully ignore
    }
  }
}
