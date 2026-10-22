/**
 * Voice Recognition Service (ASR)
 * Wraps browser Web Speech Recognition (SpeechRecognition / webkitSpeechRecognition)
 * with robust anti-echo protection, permission handling, and lifecycle recovery.
 */

import { isSpeaking, getLastSpeechEndTime } from './speechService';

export class VoiceRecognitionService {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.language = 'en-US';
    this.onResultCallback = null;
    this.onErrorCallback = null;
    this.onStateChangeCallback = null;
    this.userRequestedListening = false;
    this.restartTimeoutId = null;

    this.init();
  }

  /**
   * Checks whether the current browser environment supports Speech Recognition.
   * @returns {boolean}
   */
  static isSupported() {
    if (typeof window === 'undefined') return false;
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  init() {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = this.language;

      this.recognition.onstart = () => {
        this.isListening = true;
        if (this.onStateChangeCallback) this.onStateChangeCallback(true);
      };

      this.recognition.onresult = (event) => {
        // Anti-echo protection: Discard speech if system TTS was speaking recently
        const now = Date.now();
        if (isSpeaking() || now - getLastSpeechEndTime() < 500) {
          return;
        }

        const lastIndex = event.results.length - 1;
        const transcript = event.results[lastIndex]?.[0]?.transcript?.trim();
        if (transcript && this.onResultCallback) {
          this.onResultCallback(transcript);
        }
      };

      this.recognition.onerror = (event) => {
        console.warn('VoiceRecognitionService error:', event.error);
        if (event.error === 'not-allowed') {
          this.userRequestedListening = false;
          if (this.onErrorCallback) {
            this.onErrorCallback(
              'not-allowed',
              'Microphone access was denied. Please allow microphone permissions in browser site settings.'
            );
          }
        } else if (event.error === 'no-speech') {
          // Normal silence timeout; ignore without terminating user flow
        } else if (this.onErrorCallback) {
          this.onErrorCallback(event.error, `Recognition error: ${event.error}`);
        }
      };

      this.recognition.onend = () => {
        this.isListening = false;
        if (this.onStateChangeCallback) this.onStateChangeCallback(false);

        // Auto-restart if user explicitly kept voice control active and no terminal error occurred
        if (this.userRequestedListening) {
          clearTimeout(this.restartTimeoutId);
          this.restartTimeoutId = setTimeout(() => {
            if (this.userRequestedListening && !this.isListening) {
              try {
                this.recognition.start();
              } catch {
                // ignore restart collision
              }
            }
          }, 300);
        }
      };
    } catch (err) {
      console.warn('VoiceRecognition initialization failed:', err);
    }
  }

  setLanguage(langCode) {
    this.language = langCode === 'hi' ? 'hi-IN' : 'en-US';
    if (this.recognition) {
      this.recognition.lang = this.language;
    }
  }

  onResult(callback) {
    this.onResultCallback = callback;
  }

  onError(callback) {
    this.onErrorCallback = callback;
  }

  onStateChange(callback) {
    this.onStateChangeCallback = callback;
  }

  start() {
    if (!this.recognition) {
      this.init();
    }
    if (!this.recognition) {
      throw new Error('Speech recognition not supported in this browser.');
    }

    this.userRequestedListening = true;
    try {
      this.recognition.start();
      return true;
    } catch (err) {
      // If already started, ignore error
      if (err.name === 'InvalidStateError') {
        return true;
      }
      throw err;
    }
  }

  stop() {
    this.userRequestedListening = false;
    clearTimeout(this.restartTimeoutId);
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening = false;
  }

  restart() {
    this.stop();
    setTimeout(() => {
      this.start();
    }, 200);
  }
}

export const voiceRecognition = new VoiceRecognitionService();

export function isSpeechRecognitionSupported() {
  return VoiceRecognitionService.isSupported();
}

export function createVoiceRecognitionSession(options = {}) {
  const service = new VoiceRecognitionService();
  if (options.onResult) service.onResult(options.onResult);
  if (options.onError) service.onError(options.onError);
  if (options.onStateChange) service.onStateChange(options.onStateChange);
  return service;
}
