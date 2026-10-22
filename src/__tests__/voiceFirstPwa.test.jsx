import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import { VoiceAssistantPanel } from '../components/VoiceAssistantPanel';
import { InstallPromptModal } from '../components/InstallPromptModal';
import { SignageOcrPanel } from '../components/SignageOcrPanel';
import {
  parseVoiceCommand,
  matchLocationFromVoice,
  VOICE_INTENTS,
} from '../utils/voiceAssistant';
import { matchIndoorSignage } from '../utils/signageOcr';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';

// Mock Web Speech API
const mockSpeak = vi.fn();
Object.defineProperty(window, 'speechSynthesis', {
  value: {
    speak: mockSpeak,
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    getVoices: vi.fn().mockReturnValue([]),
  },
  writable: true,
});

// Mock Navigator vibration
const mockVibrate = vi.fn().mockReturnValue(true);
Object.defineProperty(navigator, 'vibrate', {
  value: mockVibrate,
  writable: true,
  configurable: true,
});

const SAMPLE_LOCATIONS = [
  { locationId: 'ENTRANCE_MAIN', name: 'Main Building Entrance' },
  { locationId: 'ROOM_101', name: 'Room 101 - Seminar Hall' },
  { locationId: 'ROOM_102', name: 'Room 102 - Faculty Offices' },
  { locationId: 'ROOM_103', name: 'Room 103 - Assistive Tech Lab' },
  { locationId: 'CAFETERIA', name: 'Cafeteria & Dining Hall' },
  { locationId: 'ELEVATOR_1', name: 'Elevator 1 - Accessible Lift' },
];

describe('Blind-First Mobile PWA & Voice-First Interaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Natural Language Voice Command Parsing & Fuzzy Matching', () => {
    it('accurately resolves room numbers from natural speech', () => {
      const match103 = matchLocationFromVoice('take me to room 103 please', SAMPLE_LOCATIONS);
      expect(match103).not.toBeNull();
      expect(match103.locationId).toBe('ROOM_103');

      const match101 = matchLocationFromVoice('navigate to 101', SAMPLE_LOCATIONS);
      expect(match101).not.toBeNull();
      expect(match101.locationId).toBe('ROOM_101');
    });

    it('matches facility keywords like cafeteria and elevator', () => {
      const matchCafe = matchLocationFromVoice('where is the cafeteria', SAMPLE_LOCATIONS);
      expect(matchCafe).not.toBeNull();
      expect(matchCafe.locationId).toBe('CAFETERIA');

      const matchLift = matchLocationFromVoice('guide me to the elevator', SAMPLE_LOCATIONS);
      expect(matchLift).not.toBeNull();
      expect(matchLift.locationId).toBe('ELEVATOR_1');
    });

    it('parses destination selection intent', () => {
      const result = parseVoiceCommand('Take me to Room 103', SAMPLE_LOCATIONS);
      expect(result.intent).toBe(VOICE_INTENTS.SELECT_DESTINATION);
      expect(result.location?.locationId).toBe('ROOM_103');
    });

    it('parses contextual confirmation and cancellation intents', () => {
      const confirmResult = parseVoiceCommand('yes', SAMPLE_LOCATIONS, {
        dialogState: 'AWAITING_CONFIRMATION',
      });
      expect(confirmResult.intent).toBe(VOICE_INTENTS.CONFIRM_CALCULATION);

      const cancelResult = parseVoiceCommand('no cancel', SAMPLE_LOCATIONS, {
        dialogState: 'AWAITING_CONFIRMATION',
      });
      expect(cancelResult.intent).toBe(VOICE_INTENTS.CANCEL_ACTION);
    });

    it('parses guidance control intents (start, pause, resume, repeat, stop, status)', () => {
      expect(parseVoiceCommand('start navigation').intent).toBe(VOICE_INTENTS.START_NAVIGATION);
      expect(parseVoiceCommand('pause').intent).toBe(VOICE_INTENTS.PAUSE_NAVIGATION);
      expect(parseVoiceCommand('continue guidance').intent).toBe(VOICE_INTENTS.RESUME_NAVIGATION);
      expect(parseVoiceCommand('repeat instruction').intent).toBe(VOICE_INTENTS.REPEAT_INSTRUCTION);
      expect(parseVoiceCommand('stop navigation').intent).toBe(VOICE_INTENTS.STOP_NAVIGATION);
      expect(parseVoiceCommand('status').intent).toBe(VOICE_INTENTS.STATUS_REQUEST);
      expect(parseVoiceCommand('help').intent).toBe(VOICE_INTENTS.HELP);
    });

    it('supports Hindi voice commands for accessible Indian language travelers', () => {
      expect(parseVoiceCommand('शुरू करें').intent).toBe(VOICE_INTENTS.START_NAVIGATION);
      expect(parseVoiceCommand('रुकें').intent).toBe(VOICE_INTENTS.PAUSE_NAVIGATION);
      expect(parseVoiceCommand('दोहराएं').intent).toBe(VOICE_INTENTS.REPEAT_INSTRUCTION);
      expect(parseVoiceCommand('स्थिति बताएं').intent).toBe(VOICE_INTENTS.STATUS_REQUEST);
    });
  });

  describe('2. VoiceAssistantPanel Multi-Turn Dialog Flow', () => {
    it('renders accessible onboarding instructions and giant microphone button', () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      expect(
        screen.getByRole('heading', { name: /Blind-First Voice Assistant & Guidance Flow/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('region', { name: /Voice interaction onboarding instructions/i })
      ).toBeInTheDocument();

      const micBtn = screen.getByRole('button', { name: /Start voice interaction/i });
      expect(micBtn).toBeInTheDocument();
      expect(micBtn).toHaveAttribute('aria-pressed', 'false');
    });

    it('executes destination selection -> confirmation dialog flow via simulated buttons', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      // 1. Simulate: "Take me to Room 103"
      const takeMeBtn = screen.getByRole('button', {
        name: /Simulate voice command: Take me to Room 103/i,
      });
      fireEvent.click(takeMeBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/Your destination is Room 103 - Assistive Tech Lab/i)
        ).toBeInTheDocument();
      });

      // 2. Simulate: "Yes (Confirm)"
      const yesBtn = screen.getByRole('button', {
        name: /Simulate voice command: Yes, confirm calculation/i,
      });
      fireEvent.click(yesBtn);

      await waitFor(() => {
        expect(screen.getByText(/Route calculated/i)).toBeInTheDocument();
      });

      // 3. Simulate: "Start Navigation"
      const startNavBtn = screen.getByRole('button', {
        name: /Simulate voice command: Start navigation/i,
      });
      fireEvent.click(startNavBtn);

      await waitFor(() => {
        expect(screen.getByText(/Starting navigation/i)).toBeInTheDocument();
      });
    });

    it('allows non-voice fallback command input submission', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      const input = screen.getByPlaceholderText(/Non-voice fallback: type command/i);
      const submitBtn = screen.getByRole('button', { name: /Submit typed command/i });

      fireEvent.change(input, { target: { value: 'Help' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/You can say: "Take me to Room 103"/i)).toBeInTheDocument();
      });
    });

    it('triggers tactile haptic feedback during interactions when supported', () => {
      triggerHapticFeedback(HAPTIC_PATTERNS.DANGER);
      expect(mockVibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.DANGER);

      triggerHapticFeedback(HAPTIC_PATTERNS.ARRIVAL);
      expect(mockVibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.ARRIVAL);
    });
  });

  describe('3. PWA Installation & Signage OCR Features', () => {
    it('renders PWA installation guide with Android and iOS steps', () => {
      const handleClose = vi.fn();
      render(<InstallPromptModal isOpen={true} onClose={handleClose} deferredPrompt={null} />);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Install Mobile App \(PWA Guide\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Android \(Chrome \/ Edge \/ Samsung Internet\)/i)).toBeInTheDocument();
      expect(screen.getByText(/iOS \/ iPhone \(Safari\)/i)).toBeInTheDocument();

      const closeBtn = screen.getByRole('button', { name: /Close mobile installation guide/i });
      fireEvent.click(closeBtn);
      expect(handleClose).toHaveBeenCalled();
    });

    it('matches known indoor signage patterns and provides spoken confirmation', async () => {
      const match = matchIndoorSignage('ROOM 103 - ASSISTIVE TECH LAB');
      expect(match).not.toBeNull();
      expect(match.shortCode).toBe('103');

      render(
        <AppProvider>
          <SignageOcrPanel />
        </AppProvider>
      );

      expect(screen.getByText(/Indoor Signage & Room Number OCR Reader/i)).toBeInTheDocument();

      const signBtn = screen.getByRole('button', { name: /Read sign: ROOM 103/i });
      fireEvent.click(signBtn);

      await waitFor(() => {
        expect(screen.getByText(/"ROOM 103 - ASSISTIVE TECH LAB"/i)).toBeInTheDocument();
      });
    });
  });
});
