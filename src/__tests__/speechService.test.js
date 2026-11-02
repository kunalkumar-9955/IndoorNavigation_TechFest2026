import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  speak,
  cancelSpeech,
  pauseSpeech,
  resumeSpeech,
  isSpeaking,
  getLastSpeechEndTime,
  initializeAudio,
  testAudioAnnouncement,
  getAudioStatus,
  addAudioStatusListener,
  setAudioMuted,
  AUDIO_STATUS,
  SPEECH_PRIORITY,
} from '../services/speechService';

describe('Centralized Audio & Voice Guidance Service (Stage B)', () => {
  let mockSpeak;
  let mockCancel;
  let mockPause;
  let mockResume;
  let mockVoices;

  beforeEach(() => {
    mockSpeak = vi.fn();
    mockCancel = vi.fn();
    mockPause = vi.fn();
    mockResume = vi.fn();
    mockVoices = [
      { lang: 'en-US', name: 'Google US English' },
      { lang: 'hi-IN', name: 'Google हिन्दी' },
    ];

    if (typeof window !== 'undefined') {
      window.speechSynthesis = {
        speak: mockSpeak.mockImplementation((utterance) => {
          // Simulate async completion
          setTimeout(() => {
            if (utterance.onstart) utterance.onstart();
            setTimeout(() => {
              if (utterance.onend) utterance.onend();
            }, 20);
          }, 5);
        }),
        cancel: mockCancel,
        pause: mockPause,
        resume: mockResume,
        speaking: false,
        paused: false,
        pending: false,
        getVoices: vi.fn(() => mockVoices),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };

      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.rate = 1.0;
        this.volume = 1.0;
        this.lang = 'en-US';
        this.voice = null;
        this.onstart = null;
        this.onend = null;
        this.onerror = null;
      };
    }
  });

  afterEach(async () => {
    await cancelSpeech();
    setAudioMuted(false);
  });

  it('tracks audio status transitions accurately', async () => {
    const statuses = [];
    const unsubscribe = addAudioStatusListener((status) => {
      statuses.push(status);
    });

    const initResult = await initializeAudio();
    expect(initResult.success).toBe(true);
    expect(statuses).toContain(AUDIO_STATUS.READY);
    expect(isSpeaking()).toBe(false);

    unsubscribe();
  });

  it('plays verified test utterance in selected language', async () => {
    const result = await testAudioAnnouncement('en');
    expect(result).toBe(true);
    expect(mockSpeak).toHaveBeenCalled();

    const lastCallUtterance = mockSpeak.mock.calls[mockSpeak.mock.calls.length - 1][0];
    expect(lastCallUtterance.text).toBe('Audio guidance is operational.');
    expect(lastCallUtterance.lang).toBe('en-US');
  });

  it('selects correct Hindi locale and voice when speaking in Hindi', async () => {
    const result = await testAudioAnnouncement('hi');
    expect(result).toBe(true);
    expect(mockSpeak).toHaveBeenCalled();

    const lastCallUtterance = mockSpeak.mock.calls[mockSpeak.mock.calls.length - 1][0];
    expect(lastCallUtterance.text).toBe('आवाज मार्गदर्शन सक्रिय है।');
    expect(lastCallUtterance.lang).toBe('hi-IN');
    expect(lastCallUtterance.voice?.name).toBe('Google हिन्दी');
  });

  it('suppresses duplicate speech prompts within cooldown window unless forced', async () => {
    // First call: succeeds
    const call1 = await speak('Turn left in 10 meters.', { force: false });
    expect(call1).toBe(true);

    // Immediate duplicate call: suppressed
    const call2 = await speak('Turn left in 10 meters.', { force: false });
    expect(call2).toBe(false);

    // Forced duplicate call (e.g. repeated turn instruction): allowed
    const call3 = await speak('Turn left in 10 meters.', { force: true });
    expect(call3).toBe(true);
  });

  it('cancels routine speech immediately when a SAFETY alert arrives', async () => {
    mockSpeak.mockClear();
    mockCancel.mockClear();

    await speak('Proceeding along corridor.', { priority: SPEECH_PRIORITY.ROUTINE });
    expect(mockSpeak).toHaveBeenCalledTimes(1);

    await speak('Warning: obstacle ahead in 1 meter.', { priority: SPEECH_PRIORITY.SAFETY });
    // Safety alert triggers cancellation of pending/routine audio
    expect(mockCancel).toHaveBeenCalled();
  });

  it('provides anti-echo tracking for speech recognition via getLastSpeechEndTime', async () => {
    await speak('Instruction completed.', { force: true });
    expect(getLastSpeechEndTime()).toBeGreaterThan(0);
  });

  it('supports pause, resume, and mute controls', async () => {
    pauseSpeech();
    expect(mockPause).toHaveBeenCalled();

    resumeSpeech();
    expect(mockResume).toHaveBeenCalled();

    setAudioMuted(true);
    expect(getAudioStatus()).toBe(AUDIO_STATUS.MUTED);

    const mutedSpeak = await speak('This should not speak.', { force: true });
    expect(mutedSpeak).toBe(false);
  });
});
