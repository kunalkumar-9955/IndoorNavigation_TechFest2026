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

/**
 * Safely triggers haptic vibration if supported on the device.
 * @param {number|number[]} pattern - Vibration duration or pulse pattern
 * @returns {boolean} Whether vibration was initiated
 */
export function triggerHapticFeedback(pattern = HAPTIC_PATTERNS.TAP) {
  if (typeof window === 'undefined' || !('navigator' in window) || typeof window.navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return window.navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

/**
 * Speaks an accessible announcement using Web Speech API if supported.
 * Does not throw if unsupported or blocked by browser user-gesture restrictions.
 * @param {string} text - Message to speak
 * @param {Object} [options] - Rate and pitch
 */
export function speakAnnouncement(text, options = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    const { rate = 1.0, volume = 1.0, lang = 'en-US', onStart, onEnd } = options;
    window.speechSynthesis.cancel(); // Cancel any prior speech
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.volume = volume;
    utterance.lang = lang;

    if (typeof onStart === 'function') {
      utterance.onstart = onStart;
    }
    if (typeof onEnd === 'function') {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    if (typeof window.speechSynthesis.getVoices === 'function') {
      const voices = window.speechSynthesis.getVoices();
      if (Array.isArray(voices) && voices.length > 0) {
        const langPrefix = lang.split('-')[0].toLowerCase();
        const matchedVoice = voices.find(
          (v) => v.lang && (v.lang.toLowerCase() === lang.toLowerCase() || v.lang.toLowerCase().startsWith(langPrefix))
        );
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
      }
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
