/**
 * Voice Recognition Service (ASR)
 * Provides seamless speech-to-text recognition supporting:
 * 1. Native Android Speech Recognition via @capacitor-community/speech-recognition
 * 2. Browser Web Speech API (SpeechRecognition / webkitSpeechRecognition) for PWA/Web
 * Includes anti-echo protection, auto-recovery, and Hindi/English locale support.
 */

import { Capacitor } from '@capacitor/core';
import { SpeechRecognition as NativeSpeechRecognition } from '@capacitor-community/speech-recognition';
import { isSpeaking, getLastSpeechEndTime, cancelSpeech } from './speechService';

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
    this.isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

    this.init();
  }

  /**
   * Checks whether speech recognition is available in the current environment
   * (Native Android device or browser supporting Web Speech API).
   * @returns {boolean}
   */
  static isSupported() {
    if (typeof window === 'undefined') return false;
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      return true;
    }
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  init() {
    if (typeof window === 'undefined') return;

    if (this.isNative) {
      // Native Android initialized dynamically on start()
      return;
    }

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
              'Microphone access was denied. Please allow microphone permissions in settings.'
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

  async start() {
    this.userRequestedListening = true;

    // Stop active speech synthesis before opening microphone to prevent acoustic feedback
    if (isSpeaking()) {
      await cancelSpeech();
    }

    // 1. Native Android implementation
    if (this.isNative) {
      try {
        // Check and request microphone permission natively
        const hasPermission = await NativeSpeechRecognition.hasPermission();
        if (!hasPermission?.permission) {
          const req = await NativeSpeechRecognition.requestPermissions();
          if (!req?.speechRecognition || req.speechRecognition === 'denied') {
            this.userRequestedListening = false;
            if (this.onErrorCallback) {
              this.onErrorCallback(
                'not-allowed',
                'Microphone permission was denied. Please enable microphone permissions in Android Settings.'
              );
            }
            return false;
          }
        }

        const isAvail = await NativeSpeechRecognition.available();
        if (!isAvail?.available) {
          throw new Error('Native speech recognition is not available on this Android device.');
        }

        this.isListening = true;
        if (this.onStateChangeCallback) this.onStateChangeCallback(true);

        const promptText = this.language.startsWith('hi')
          ? 'मंज़िल या कमांड बोलें...'
          : 'Speak your destination or command...';

        const result = await NativeSpeechRecognition.start({
          language: this.language,
          maxResults: 1,
          prompt: promptText,
          partialResults: false,
          popup: false,
        });

        this.isListening = false;
        if (this.onStateChangeCallback) this.onStateChangeCallback(false);

        if (result?.matches && result.matches.length > 0) {
          const transcript = result.matches[0]?.trim();
          const now = Date.now();
          if (!isSpeaking() && now - getLastSpeechEndTime() >= 400 && transcript) {
            if (this.onResultCallback) this.onResultCallback(transcript);
          }
        }

        // Loop continuation if user kept voice active
        if (this.userRequestedListening) {
          clearTimeout(this.restartTimeoutId);
          this.restartTimeoutId = setTimeout(() => {
            if (this.userRequestedListening && !this.isListening) {
              this.start().catch(() => {});
            }
          }, 350);
        }
        return true;
      } catch (err) {
        this.isListening = false;
        if (this.onStateChangeCallback) this.onStateChangeCallback(false);
        console.warn('Native speech recognition error:', err);
        if (this.onErrorCallback) {
          this.onErrorCallback('native-error', err.message || 'Speech recognition failed');
        }
        return false;
      }
    }

    // 2. Web / PWA SpeechRecognition fallback
    if (!this.recognition) {
      this.init();
    }
    if (!this.recognition) {
      throw new Error('Speech recognition not supported in this environment.');
    }

    try {
      this.recognition.start();
      return true;
    } catch (err) {
      if (err.name === 'InvalidStateError') {
        return true;
      }
      throw err;
    }
  }

  async stop() {
    this.userRequestedListening = false;
    clearTimeout(this.restartTimeoutId);

    if (this.isNative) {
      try {
        await NativeSpeechRecognition.stop();
      } catch {
        // ignore
      }
    } else if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening = false;
    if (this.onStateChangeCallback) this.onStateChangeCallback(false);
  }

  restart() {
    this.stop();
    setTimeout(() => {
      this.start().catch(() => {});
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
