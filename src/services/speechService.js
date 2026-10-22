/**
 * Accessible Speech Synthesis Service (TTS)
 * Manages audio announcements with priority queuing (safety-critical vs routine),
 * speech rate adjustment, multilingual voice resolution (en/hi), and anti-echo tracking.
 */

let isCurrentlySpeaking = false;
let lastSpeechEndTime = 0;
let _currentUtterance = null;

export const SPEECH_PRIORITY = {
  SAFETY: 'safety',   // Obstacle warnings, turn directions, emergency alerts (interrupts routine speech)
  ROUTINE: 'routine', // Status checks, onboarding, general feedback
};

/**
 * Checks if the browser speech synthesis engine is currently speaking.
 * @returns {boolean}
 */
export function isSpeaking() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  return isCurrentlySpeaking || window.speechSynthesis.speaking;
}

/**
 * Returns timestamp of when the last speech utterance finished.
 * @returns {number}
 */
export function getLastSpeechEndTime() {
  return lastSpeechEndTime;
}

/**
 * Speaks a given text message with priority management and voice matching.
 *
 * @param {string} text - Message to speak
 * @param {Object} [options] - Configuration
 * @param {'safety'|'routine'} [options.priority='routine'] - Speech priority
 * @param {number} [options.rate=1.0] - Speech rate (0.7 to 1.6)
 * @param {number} [options.volume=1.0] - Speech volume (0.0 to 1.0)
 * @param {string} [options.lang='en-US'] - Language code ('en-US' or 'hi-IN')
 * @param {Function} [options.onStart] - Callback when speech starts
 * @param {Function} [options.onEnd] - Callback when speech completes or errors
 * @returns {boolean} Whether speech was initiated
 */
export function speak(text, options = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    return false;
  }

  const {
    priority = SPEECH_PRIORITY.ROUTINE,
    rate = 1.0,
    volume = 1.0,
    lang = 'en-US',
    onStart,
    onEnd,
  } = options;

  try {
    // Safety alerts immediately interrupt existing speech
    if (priority === SPEECH_PRIORITY.SAFETY || !isCurrentlySpeaking) {
      window.speechSynthesis.cancel();
    }

    const utterance = new window.SpeechSynthesisUtterance(text);
    _currentUtterance = utterance;
    utterance.rate = Math.max(0.6, Math.min(1.8, rate));
    utterance.volume = Math.max(0.0, Math.min(1.0, volume));
    utterance.lang = lang;

    // Resolve matching voice for selected language
    if (typeof window.speechSynthesis.getVoices === 'function') {
      const voices = window.speechSynthesis.getVoices();
      if (Array.isArray(voices) && voices.length > 0) {
        const langPrefix = lang.split('-')[0].toLowerCase();
        const matched = voices.find(
          (v) =>
            v.lang &&
            (v.lang.toLowerCase() === lang.toLowerCase() ||
              v.lang.toLowerCase().startsWith(langPrefix))
        );
        if (matched) {
          utterance.voice = matched;
        }
      }
    }

    utterance.onstart = () => {
      isCurrentlySpeaking = true;
      if (typeof onStart === 'function') onStart();
    };

    const handleCompletion = () => {
      isCurrentlySpeaking = false;
      lastSpeechEndTime = Date.now();
      _currentUtterance = null;
      if (typeof onEnd === 'function') onEnd();
    };

    utterance.onend = handleCompletion;
    utterance.onerror = handleCompletion;

    _currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    console.warn('SpeechService synthesis error:', err);
    isCurrentlySpeaking = false;
    return false;
  }
}

/**
 * Immediately cancels all active and queued speech utterances.
 */
export function cancelSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  isCurrentlySpeaking = false;
  lastSpeechEndTime = Date.now();
  _currentUtterance = null;
}

/**
 * Pauses active speech synthesis.
 */
export function pauseSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

/**
 * Resumes paused speech synthesis.
 */
export function resumeSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export const speakAnnouncement = speak;
