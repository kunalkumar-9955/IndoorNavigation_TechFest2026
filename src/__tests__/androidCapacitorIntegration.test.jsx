import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VoiceRecognitionService, isSpeechRecognitionSupported } from '../services/voiceRecognition';
import { HapticService } from '../services/hapticService';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';

class MockSpeechRecognition {
  constructor() {
    this.start = vi.fn();
    this.stop = vi.fn();
    this.abort = vi.fn();
    this.addEventListener = vi.fn();
    this.removeEventListener = vi.fn();
  }
}

describe('Android & Capacitor Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.webkitSpeechRecognition = MockSpeechRecognition;
  });

  describe('VoiceRecognitionService Hybrid Architecture', () => {
    it('reports supported when window SpeechRecognition is available in browser', () => {
      expect(isSpeechRecognitionSupported()).toBe(true);
    });

    it('creates an instance with default en-US language and updates to hi-IN', () => {
      const service = new VoiceRecognitionService();
      expect(service.language).toBe('en-US');

      service.setLanguage('hi');
      expect(service.language).toBe('hi-IN');

      service.setLanguage('en');
      expect(service.language).toBe('en-US');
    });

    it('attaches callbacks for result, error, and state change', () => {
      const service = new VoiceRecognitionService();
      const onResult = vi.fn();
      const onError = vi.fn();
      const onStateChange = vi.fn();

      service.onResult(onResult);
      service.onError(onError);
      service.onStateChange(onStateChange);

      expect(service.onResultCallback).toBe(onResult);
      expect(service.onErrorCallback).toBe(onError);
      expect(service.onStateChangeCallback).toBe(onStateChange);
    });

    it('handles start and stop lifecycle gracefully', async () => {
      const service = new VoiceRecognitionService();
      expect(service.isListening).toBe(false);

      const started = await service.start();
      expect(typeof started).toBe('boolean');

      await service.stop();
      expect(service.isListening).toBe(false);
    });
  });

  describe('HapticService Tactile Guidance', () => {
    it('executes light, medium, and heavy impact tactile cues without error', async () => {
      await expect(HapticService.lightImpact()).resolves.not.toThrow();
      await expect(HapticService.mediumImpact()).resolves.not.toThrow();
      await expect(HapticService.heavyImpact()).resolves.not.toThrow();
    });

    it('triggers directional turn patterns for left, right, and straight', async () => {
      await expect(HapticService.triggerTurnPattern('left')).resolves.not.toThrow();
      await expect(HapticService.triggerTurnPattern('right')).resolves.not.toThrow();
      await expect(HapticService.triggerTurnPattern('straight')).resolves.not.toThrow();
    });

    it('triggers safety obstacle alerts and arrival confirmation patterns', async () => {
      await expect(HapticService.triggerObstacleAlert()).resolves.not.toThrow();
      await expect(HapticService.triggerArrivalSuccess()).resolves.not.toThrow();
    });
  });

  describe('triggerHapticFeedback Browser Capabilities Bridge', () => {
    it('accepts various pattern constants safely', () => {
      expect(() => triggerHapticFeedback(HAPTIC_PATTERNS.TAP)).not.toThrow();
      expect(() => triggerHapticFeedback(HAPTIC_PATTERNS.TURN)).not.toThrow();
      expect(() => triggerHapticFeedback(HAPTIC_PATTERNS.DANGER)).not.toThrow();
      expect(() => triggerHapticFeedback(HAPTIC_PATTERNS.ARRIVAL)).not.toThrow();
    });
  });
});
