/**
 * Browser Capabilities & Accessibility Feedback Utility
 * Detects support for Speech Synthesis (Web Speech API), MediaDevices (Camera),
 * LocalStorage, and Vibration, with user-facing accessibility messaging.
 */

export function checkBrowserCapabilities() {
  const isClient = typeof window !== 'undefined';

  const speechSynthesisSupported =
    isClient && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  const mediaDevicesSupported =
    isClient &&
    'navigator' in window &&
    'mediaDevices' in window.navigator &&
    typeof window.navigator.mediaDevices.getUserMedia === 'function';

  const speechRecognitionSupported =
    isClient && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const vibrationSupported = isClient && 'navigator' in window && typeof window.navigator.vibrate === 'function';

  const touchSupported =
    isClient && ('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0));

  return {
    speechSynthesis: speechSynthesisSupported,
    speechRecognition: speechRecognitionSupported,
    camera: mediaDevicesSupported,
    vibration: vibrationSupported,
    touch: touchSupported,
    allCriticalFeaturesAvailable: speechSynthesisSupported,
  };
}

/**
 * Standard tactile haptic patterns for navigation events
 */
export const HAPTIC_PATTERNS = {
  TAP: 50,
  STEP: 100,
  TURN: [80, 50, 80],
  DANGER: [150, 50, 150, 50, 200],
  ARRIVAL: [100, 50, 100, 50, 300],
  ERROR: [200, 100, 200],
};

import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/**
 * Safely triggers tactile feedback across Native Android (Capacitor) and Web (Navigator.vibrate).
 * @param {number|number[]} pattern - Vibration duration or pulse pattern
 * @returns {boolean} Whether vibration was initiated
 */
export function triggerHapticFeedback(pattern = HAPTIC_PATTERNS.TAP) {
  if (typeof window === 'undefined') return false;

  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    try {
      if (pattern === HAPTIC_PATTERNS.DANGER || pattern === HAPTIC_PATTERNS.ERROR) {
        Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
      } else if (pattern === HAPTIC_PATTERNS.ARRIVAL) {
        Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      } else if (pattern === HAPTIC_PATTERNS.TURN || pattern === HAPTIC_PATTERNS.STEP) {
        Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
      } else {
        Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  if ('navigator' in window && typeof window.navigator.vibrate === 'function') {
    try {
      return window.navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }

  return false;
}

import { speak as centralSpeak } from '../services/speechService';

/**
 * Speaks an accessible announcement via the centralized audio engine.
 * @param {string} text - Message to speak
 * @param {Object} [options] - Rate, volume, language, and callbacks
 */
export function speakAnnouncement(text, options = {}) {
  return centralSpeak(text, options);
}

