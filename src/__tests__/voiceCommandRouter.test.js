import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  routeVoiceCommand,
  normalizeSpeech,
  ROUTER_INTENTS,
} from '../services/voiceCommandRouter';
import {
  speakAnnouncement,
} from '../services/speechService';
import {
  createVoiceRecognitionSession,
  isSpeechRecognitionSupported,
} from '../services/voiceRecognition';

const MOCK_LOCATIONS = [
  { id: 'ENTRANCE_MAIN', label: 'Main Entrance & Lobby' },
  { id: 'ROOM_101', label: 'Room 101 - Seminar Hall' },
  { id: 'ROOM_102', label: 'Room 102 - Faculty Office' },
  { id: 'ROOM_103', label: 'Room 103 - Assistive Tech Lab' },
  { id: 'ROOM_201', label: 'Room 201 - Central Library' },
  { id: 'ROOM_202', label: 'Room 202 - Computer Lab' },
  { id: 'CAFETERIA', label: 'Cafeteria & Dining Hall' },
  { id: 'INFO_DESK', label: 'Reception & Help Desk' },
  { id: 'ELEVATOR_1', label: 'Elevator 1' },
];

describe('Voice Command Router & Speech Services (Phase 4 Master Specification)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Speech Normalization', () => {
    it('normalizes speech by stripping punctuation and extraneous whitespace', () => {
      expect(normalizeSpeech('  Take me to, Room 103!!?  ')).toBe('take me to room 103');
      expect(normalizeSpeech('Help... please!')).toBe('help please');
      expect(normalizeSpeech('')).toBe('');
      expect(normalizeSpeech(null)).toBe('');
    });
  });

  describe('2. General & Help Commands', () => {
    it('routes "Help" and "What can I say?"', () => {
      expect(routeVoiceCommand('Help', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.HELP);
      expect(routeVoiceCommand('What can I say?', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.HELP);
    });

    it('routes "Repeat instructions" and "Repeat setup"', () => {
      expect(routeVoiceCommand('Repeat instructions', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.REPEAT_SETUP);
      expect(routeVoiceCommand('Repeat setup', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.REPEAT_SETUP);
    });

    it('routes "Check system status"', () => {
      expect(routeVoiceCommand('Check system status', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.CHECK_STATUS);
      expect(routeVoiceCommand('Status', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.CHECK_STATUS);
    });

    it('routes "Cancel"', () => {
      expect(routeVoiceCommand('Cancel', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.CANCEL);
      expect(routeVoiceCommand('Never mind', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.CANCEL);
    });
  });

  describe('3. Destination Selection & Ambiguity Resolution', () => {
    it('routes "Take me to Room 103"', () => {
      const res = routeVoiceCommand('Take me to Room 103', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.SELECT_DESTINATION);
      expect(res.params?.location?.id).toBe('ROOM_103');
    });

    it('routes "Navigate to Reception"', () => {
      const res = routeVoiceCommand('Navigate to Reception', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.SELECT_DESTINATION);
      expect(res.params?.location?.id).toBe('INFO_DESK');
    });

    it('routes "Go to the library"', () => {
      const res = routeVoiceCommand('Go to the library', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.SELECT_DESTINATION);
      expect(res.params?.location?.id).toBe('ROOM_201');
    });

    it('routes "Find the nearest accessible exit"', () => {
      const res = routeVoiceCommand('Find the nearest accessible exit', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.FIND_ACCESSIBLE_EXIT);
    });

    it('routes "Choose another destination" and "Cancel destination selection"', () => {
      expect(routeVoiceCommand('Choose another destination', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.CANCEL_DESTINATION
      );
      expect(routeVoiceCommand('Cancel destination selection', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.CANCEL_DESTINATION
      );
    });

    it('detects ambiguity when user simply says "Go to the lab"', () => {
      const res = routeVoiceCommand('Go to the lab', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.AMBIGUOUS_DESTINATION);
      expect(res.params?.candidates?.length).toBe(2);
    });

    it('handles non-existent destinations safely without fabricating locations', () => {
      const res = routeVoiceCommand('Take me to the Swimming Pool', MOCK_LOCATIONS);
      expect(res.intent).toBe(ROUTER_INTENTS.LOCATION_NOT_FOUND);
    });
  });

  describe('4. Turn-by-Turn Navigation Control Commands', () => {
    it('routes "Start navigation"', () => {
      expect(routeVoiceCommand('Start navigation', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.START_NAVIGATION
      );
    });

    it('routes "Pause navigation" and "Resume navigation"', () => {
      expect(routeVoiceCommand('Pause navigation', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.PAUSE_NAVIGATION
      );
      expect(routeVoiceCommand('Resume navigation', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.RESUME_NAVIGATION
      );
    });

    it('routes "Stop navigation"', () => {
      expect(routeVoiceCommand('Stop navigation', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.STOP_NAVIGATION
      );
    });

    it('routes "Repeat direction"', () => {
      expect(routeVoiceCommand('Repeat direction', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.REPEAT_DIRECTION
      );
    });

    it('routes "Next instruction" and "Previous instruction"', () => {
      expect(routeVoiceCommand('Next instruction', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.NEXT_INSTRUCTION
      );
      expect(routeVoiceCommand('Previous instruction', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.PREV_INSTRUCTION
      );
    });

    it('routes "Where am I?" and distance remaining queries', () => {
      expect(routeVoiceCommand('Where am I?', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.WHERE_AM_I
      );
      expect(routeVoiceCommand('How far is the destination?', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.DISTANCE_REMAINING
      );
      expect(routeVoiceCommand('How much of the route is left?', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.DISTANCE_REMAINING
      );
    });
  });

  describe('5. Camera Vision & Checkpoint Commands', () => {
    it('routes "Start camera vision" and "Stop camera vision"', () => {
      expect(routeVoiceCommand('Start camera vision', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.START_CAMERA_VISION
      );
      expect(routeVoiceCommand('Stop camera vision', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.STOP_CAMERA_VISION
      );
    });

    it('routes "Scan checkpoint"', () => {
      expect(routeVoiceCommand('Scan checkpoint', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.SCAN_CHECKPOINT
      );
    });

    it('routes "Repeat last camera alert"', () => {
      expect(routeVoiceCommand('Repeat last camera alert', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.REPEAT_CAMERA_ALERT
      );
    });

    it('routes "What can you detect?"', () => {
      expect(routeVoiceCommand('What can you detect?', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.WHAT_CAN_YOU_DETECT
      );
    });
  });

  describe('6. Accessibility & Speech Rate Commands', () => {
    it('routes "Speak more slowly" and "Speak faster"', () => {
      expect(routeVoiceCommand('Speak more slowly', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.SPEAK_SLOWER
      );
      expect(routeVoiceCommand('Speak faster', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.SPEAK_FASTER
      );
    });

    it('routes "Restart voice control"', () => {
      expect(routeVoiceCommand('Restart voice control', MOCK_LOCATIONS).intent).toBe(
        ROUTER_INTENTS.RESTART_VOICE_CONTROL
      );
    });
  });

  describe('7. SpeechService and Anti-Echo State Tracking', () => {
    it('speaks safely through window.speechSynthesis and tracks speaking state', () => {
      const mockSpeakFn = vi.fn((u) => {
        if (u.onstart) u.onstart();
        setTimeout(() => {
          if (u.onend) u.onend();
        }, 10);
      });

      // Provide window.SpeechSynthesisUtterance and speechSynthesis mock
      window.SpeechSynthesisUtterance = class MockSpeechSynthesisUtterance {
        constructor(text) {
          this.text = text;
        }
      };

      window.speechSynthesis = {
        speak: mockSpeakFn,
        cancel: vi.fn(),
        getVoices: vi.fn().mockReturnValue([]),
      };

      const result = speakAnnouncement('Test message for speech service', { priority: 'safety' });
      expect(result).toBe(true);
      expect(mockSpeakFn).toHaveBeenCalledTimes(1);
    });

    it('detects speech recognition browser availability', () => {
      expect(typeof isSpeechRecognitionSupported()).toBe('boolean');
    });

    it('creates voice recognition session safely without crashing in test environments', () => {
      const session = createVoiceRecognitionSession({
        onResult: vi.fn(),
        onError: vi.fn(),
      });
      expect(session).toBeDefined();
      expect(typeof session.start).toBe('function');
      expect(typeof session.stop).toBe('function');
    });
  });

  describe('8. Part A4 Obstacle & Turn Commands', () => {
    it('routes "Turn left" and "Turn right" in English and Hindi', () => {
      expect(routeVoiceCommand('Turn left', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_LEFT);
      expect(routeVoiceCommand('Take a left turn', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_LEFT);
      expect(routeVoiceCommand('बायें मुड़ें', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_LEFT);

      expect(routeVoiceCommand('Turn right', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_RIGHT);
      expect(routeVoiceCommand('Take a right turn', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_RIGHT);
      expect(routeVoiceCommand('दायें मुड़ें', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.TURN_RIGHT);
    });

    it('routes "Repeat obstacle warning" and "What do you detect?"', () => {
      expect(routeVoiceCommand('Repeat obstacle warning', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.REPEAT_CAMERA_ALERT);
      expect(routeVoiceCommand('Repeat warning', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.REPEAT_CAMERA_ALERT);
      expect(routeVoiceCommand('बाधा चेतावनी दोहराएं', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.REPEAT_CAMERA_ALERT);

      expect(routeVoiceCommand('What do you detect?', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.WHAT_CAN_YOU_DETECT);
      expect(routeVoiceCommand('What is in front of me?', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.WHAT_CAN_YOU_DETECT);
      expect(routeVoiceCommand('सामने क्या है', MOCK_LOCATIONS).intent).toBe(ROUTER_INTENTS.WHAT_CAN_YOU_DETECT);
    });
  });
});
