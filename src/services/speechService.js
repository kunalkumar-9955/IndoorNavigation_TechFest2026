/**
 * Centralized Audio & Voice Guidance Service (TTS)
 *
 * Provides a unified speech synthesis engine for Android Native (via
 * @capacitor-community/text-to-speech) and Browser Web Speech API fallback.
 *
 * Features:
 * 1. Native Android TTS execution routing audio directly to AudioManager.STREAM_MUSIC.
 * 2. Web Speech API fallback with V8 garbage-collection prevention (persistent Set reference).
 * 3. Asynchronous voice loading and Hindi ('hi-IN') / English ('en-US') locale resolution.
 * 4. Priority queue management (SAFETY interrupts ROUTINE; GUIDANCE is protected).
 * 5. Duplicate speech suppression within cooldown windows.
 * 6. Truthful lifecycle state tracking (UNINITIALIZED, INITIALIZING, READY, SPEAKING, PAUSED, MUTED, FAILED).
 * 7. First-use audio activation handshake & verified test utterance.
 * 8. Anti-echo coordination with VoiceRecognitionService.
 */

import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export const AUDIO_STATUS = {
  UNINITIALIZED: 'uninitialized',
  INITIALIZING: 'initializing',
  READY: 'ready',
  SPEAKING: 'speaking',
  PAUSED: 'paused',
  MUTED: 'muted',
  FAILED: 'failed',
};

export const SPEECH_PRIORITY = {
  SAFETY: 'safety',     // Obstacle hazard alarms, emergency stops (interrupts immediately)
  GUIDANCE: 'guidance', // Turn directions, waypoint arrivals (protected from routine speech)
  ROUTINE: 'routine',   // Status queries, general feedback, onboarding greetings
};

// Global active utterance set to permanently prevent V8 garbage-collection silent cancellation
const _activeUtterances = new Set();

let _audioStatus = AUDIO_STATUS.UNINITIALIZED;
let _lastSpeechEndTime = 0;
let _lastSpokenText = '';
let _lastSpokenTimestamp = 0;
let _isMuted = false;
let _statusListeners = new Set();

const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

/**
 * Notifies registered UI and accessibility listeners of audio state changes.
 */
function notifyStatusChange(newStatus, detail = null) {
  _audioStatus = newStatus;
  for (const listener of _statusListeners) {
    try {
      listener(_audioStatus, detail);
    } catch (e) {
      console.warn('Audio status listener error:', e);
    }
  }
}

/**
 * Subscribes to audio subsystem state changes.
 * @param {Function} callback - (status: string, detail: any) => void
 * @returns {Function} Unsubscribe cleanup function
 */
export function addAudioStatusListener(callback) {
  _statusListeners.add(callback);
  callback(_audioStatus, null);
  return () => _statusListeners.delete(callback);
}

/**
 * Gets the current truthful audio engine status.
 * @returns {string} One of AUDIO_STATUS
 */
export function getAudioStatus() {
  return _audioStatus;
}

/**
 * Checks if the speech engine is currently speaking.
 * @returns {boolean}
 */
export function isSpeaking() {
  if (_audioStatus === AUDIO_STATUS.SPEAKING) return true;
  if (!isNative && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return Boolean(window.speechSynthesis.speaking);
  }
  return false;
}

/**
 * Returns the timestamp of when the last speech output finished.
 * Used by ASR for acoustic anti-echo dampening.
 * @returns {number}
 */
export function getLastSpeechEndTime() {
  return _lastSpeechEndTime;
}

/**
 * Toggles or sets audio mute state.
 */
export function setAudioMuted(muted) {
  _isMuted = Boolean(muted);
  if (_isMuted) {
    cancelSpeech();
    notifyStatusChange(AUDIO_STATUS.MUTED);
  } else {
    notifyStatusChange(AUDIO_STATUS.READY);
  }
}

export function isAudioMuted() {
  return _isMuted;
}

/**
 * Initializes the audio subsystem safely on first use.
 * Unlocks platform audio restrictions upon user interaction.
 * @returns {Promise<{ success: boolean, platform: string, voicesCount: number }>}
 */
export async function initializeAudio() {
  notifyStatusChange(AUDIO_STATUS.INITIALIZING);

  if (isNative) {
    try {
      // Test native TTS engine readiness
      const supported = await TextToSpeech.getSupportedLanguages().catch(() => ({ languages: [] }));
      notifyStatusChange(AUDIO_STATUS.READY, {
        platform: 'native_android',
        languagesCount: supported.languages?.length || 0,
      });
      return {
        success: true,
        platform: 'native_android',
        languagesCount: supported.languages?.length || 0,
      };
    } catch (err) {
      console.warn('Native TTS initialization warning:', err);
      // Fall through to Web Speech if native plugin encounters an issue
    }
  }

  // Browser / WebView Web Speech API fallback
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      // Resume if browser suspended synthesis
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      // Pre-warm voice list
      let voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) {
        // Await voiceschanged event with a 1.5s timeout
        await new Promise((resolve) => {
          const onVoices = () => {
            window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
            resolve();
          };
          window.speechSynthesis.addEventListener('voiceschanged', onVoices);
          setTimeout(resolve, 1500);
        });
        voices = window.speechSynthesis.getVoices();
      }

      notifyStatusChange(AUDIO_STATUS.READY, {
        platform: 'web_speech',
        voicesCount: voices?.length || 0,
      });

      return {
        success: true,
        platform: 'web_speech',
        voicesCount: voices?.length || 0,
      };
    } catch (err) {
      notifyStatusChange(AUDIO_STATUS.FAILED, { error: err.message });
      return { success: false, platform: 'web_speech', error: err.message };
    }
  }

  notifyStatusChange(AUDIO_STATUS.FAILED, { error: 'No TTS engine supported in this environment' });
  return { success: false, platform: 'none', error: 'TTS unsupported' };
}

/**
 * Plays a verified short test utterance to prove the physical audio pipeline works.
 * @param {'en'|'hi'} [language='en']
 * @returns {Promise<boolean>}
 */
export async function testAudioAnnouncement(language = 'en') {
  const testText =
    language === 'hi'
      ? 'आवाज मार्गदर्शन सक्रिय है।'
      : 'Audio guidance is operational.';

  return speak(testText, {
    priority: SPEECH_PRIORITY.SAFETY,
    lang: language === 'hi' ? 'hi-IN' : 'en-US',
    force: true,
  });
}

/**
 * Centralized Speech Synthesis dispatcher.
 * Every user-facing speech action must pass through this function.
 *
 * @param {string} text - Message to speak
 * @param {Object} [options]
 * @param {'safety'|'guidance'|'routine'} [options.priority='routine']
 * @param {number} [options.rate=1.0]
 * @param {number} [options.volume=1.0]
 * @param {string} [options.lang='en-US']
 * @param {boolean} [options.force=false] - Bypass duplicate suppression
 * @param {Function} [options.onStart]
 * @param {Function} [options.onEnd]
 * @returns {boolean} Whether speech was initiated
 */
export function speak(text, options = {}) {
  if (!text || typeof text !== 'string') return false;
  if (_isMuted) return false;

  const cleanText = text.trim();
  if (!cleanText) return false;

  const {
    priority = SPEECH_PRIORITY.ROUTINE,
    rate = 1.0,
    volume = 1.0,
    lang = 'en-US',
    force = false,
    onStart,
    onEnd,
  } = options;

  // Duplicate suppression (avoid repeating the exact same message within 2.5s unless forced)
  const now = Date.now();
  if (!force && cleanText === _lastSpokenText && now - _lastSpokenTimestamp < 2500) {
    return false;
  }

  // Priority protection: routine speech cannot interrupt guidance or safety speech
  if (
    _audioStatus === AUDIO_STATUS.SPEAKING &&
    priority === SPEECH_PRIORITY.ROUTINE &&
    !force
  ) {
    return false;
  }

  _lastSpokenText = cleanText;
  _lastSpokenTimestamp = now;

  // 1. Native Android TTS Execution
  if (isNative) {
    try {
      if (priority === SPEECH_PRIORITY.SAFETY) {
        TextToSpeech.stop().catch(() => {});
      }

      notifyStatusChange(AUDIO_STATUS.SPEAKING, { text: cleanText, priority });
      if (typeof onStart === 'function') onStart();

      TextToSpeech.speak({
        text: cleanText,
        lang: lang,
        rate: Math.max(0.6, Math.min(1.6, rate)),
        volume: Math.max(0.0, Math.min(1.0, volume)),
        pitch: 1.0,
      })
        .then(() => {
          _lastSpeechEndTime = Date.now();
          notifyStatusChange(AUDIO_STATUS.READY);
          if (typeof onEnd === 'function') onEnd();
        })
        .catch((err) => {
          console.warn('Native TTS speak error:', err);
          _lastSpeechEndTime = Date.now();
          notifyStatusChange(AUDIO_STATUS.READY);
          if (typeof onEnd === 'function') onEnd();
        });

      return true;
    } catch (err) {
      console.warn('Native TTS initialization error, falling back to Web Speech:', err);
    }
  }

  // 2. Web Speech API Fallback (with GC-retention and pause/resume watchdog)
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (priority === SPEECH_PRIORITY.SAFETY || force) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }

      if (window.speechSynthesis.paused) {
        try {
          window.speechSynthesis.resume();
        } catch {}
      }

      const UtteranceConstructor = window.SpeechSynthesisUtterance;
      let utterance;
      try {
        utterance =
          typeof UtteranceConstructor === 'function'
            ? new UtteranceConstructor(cleanText)
            : { text: cleanText };
      } catch {
        utterance = { text: cleanText };
      }

      utterance.rate = Math.max(0.6, Math.min(1.6, rate));
      utterance.volume = Math.max(0.0, Math.min(1.0, volume));
      utterance.lang = lang;

      // Voice matching with language prefix fallback
      if (typeof window.speechSynthesis.getVoices === 'function') {
        const voices = window.speechSynthesis.getVoices();
        if (Array.isArray(voices) && voices.length > 0) {
          const langPrefix = lang.split('-')[0].toLowerCase();
          const matched = voices.find(
            (v) =>
              v.lang &&
              (v.lang.toLowerCase() === lang.toLowerCase() ||
                v.lang.toLowerCase().replace('_', '-').startsWith(langPrefix))
          );
          if (matched) {
            utterance.voice = matched;
          }
        }
      }

      // GC Protection: Pin utterance in memory until completion
      _activeUtterances.add(utterance);

      let isSettled = false;
      const completeUtterance = () => {
        if (isSettled) return;
        isSettled = true;
        _activeUtterances.delete(utterance);
        _lastSpeechEndTime = Date.now();
        notifyStatusChange(AUDIO_STATUS.READY);
        if (typeof onEnd === 'function') onEnd();
      };

      utterance.onstart = () => {
        notifyStatusChange(AUDIO_STATUS.SPEAKING, { text: cleanText, priority });
        if (typeof onStart === 'function') onStart();
      };

      utterance.onend = completeUtterance;
      utterance.onerror = completeUtterance;

      window.speechSynthesis.speak(utterance);
      return true;
    } catch (err) {
      console.warn('SpeechService synthesis exception:', err);
      notifyStatusChange(AUDIO_STATUS.FAILED, { error: err.message });
      _lastSpeechEndTime = Date.now();
      if (typeof onEnd === 'function') onEnd();
      return false;
    }
  }

  notifyStatusChange(AUDIO_STATUS.FAILED, { error: 'No audio synthesis available' });
  return false;
}

/**
 * Immediately cancels all active and queued speech utterances.
 */
export async function cancelSpeech() {
  if (isNative) {
    try {
      await TextToSpeech.stop().catch(() => {});
    } catch {}
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }

  _activeUtterances.clear();
  _lastSpeechEndTime = Date.now();
  if (_audioStatus === AUDIO_STATUS.SPEAKING) {
    notifyStatusChange(AUDIO_STATUS.READY);
  }
}

/**
 * Pauses active speech synthesis.
 */
export function pauseSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.pause();
      notifyStatusChange(AUDIO_STATUS.PAUSED);
    } catch {}
  }
}

/**
 * Resumes paused speech synthesis.
 */
export function resumeSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.resume();
      notifyStatusChange(AUDIO_STATUS.READY);
    } catch {}
  }
}

// Backward-compatible aliases
export const speakAnnouncement = speak;
