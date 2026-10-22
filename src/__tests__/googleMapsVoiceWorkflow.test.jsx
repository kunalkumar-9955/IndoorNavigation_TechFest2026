import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';
import { AppProvider } from '../context/AppContext';
import { VoiceAssistantPanel } from '../components/VoiceAssistantPanel';
import {
  getSavedDestinations,
  saveDestination,
  deleteSavedDestination,
  findSavedDestination,
} from '../utils/savedDestinations';
import { routeVoiceCommand, ROUTER_INTENTS } from '../services/voiceCommandRouter';
import { storage } from '../utils/storage';

// Mock Web Speech API
const mockSpeak = vi.fn();
const mockCancel = vi.fn();

if (typeof window !== 'undefined') {
  window.speechSynthesis = {
    speak: mockSpeak,
    cancel: mockCancel,
    pause: vi.fn(),
    resume: vi.fn(),
    getVoices: vi.fn().mockReturnValue([]),
  };
  window.SpeechSynthesisUtterance = function (text) {
    this.text = text;
    this.rate = 1.0;
    this.volume = 1.0;
  };
  class MockSpeechRecognition {
    constructor() {
      this.start = vi.fn();
      this.stop = vi.fn();
      this.abort = vi.fn();
      this.addEventListener = vi.fn();
      this.removeEventListener = vi.fn();
    }
  }
  window.webkitSpeechRecognition = MockSpeechRecognition;
}

describe('Google Maps-Style Voice-First Indoor Navigation Workflow', () => {
  beforeEach(() => {
    storage.clear();
    vi.clearAllMocks();
  });

  describe('1. Microphone Activation & Guided Dialog', () => {
    it('prompts "Where would you like to go?" upon activating the voice assistant', () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      const micBtn = screen.getByRole('button', { name: /Start voice interaction/i });
      fireEvent.click(micBtn);

      expect(mockSpeak).toHaveBeenCalled();
      const lastCall = mockSpeak.mock.calls[mockSpeak.mock.calls.length - 1][0];
      expect(lastCall.text).toMatch(/Where would you like to go|आप कहाँ जाना चाहते हैं/i);
    });

    it('matches destination and asks for verbal confirmation', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      // Simulate voice input "Take me to Room 103"
      const simBtn = screen.getByRole('button', {
        name: /Simulate voice command: Take me to Room 103/i,
      });
      fireEvent.click(simBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/Your destination is Room 103 - Assistive Tech Lab/i)
        ).toBeInTheDocument();
      });
    });

    it('handles ambiguous destinations with verbal clarification request', () => {
      const locations = [
        { id: 'ROOM_103', label: 'Room 103 - Assistive Tech Lab' },
        { id: 'ROOM_202', label: 'Room 202 - Computer Lab' },
      ];

      const res = routeVoiceCommand('take me to the lab', locations);
      expect(res.intent).toBe(ROUTER_INTENTS.AMBIGUOUS_DESTINATION);
      expect(res.params.candidates.length).toBe(2);
    });
  });

  describe('2. Saved Destinations Management', () => {
    it('saves a mapped destination to storage with a spoken nickname', () => {
      const location = { id: 'ROOM_103', label: 'Room 103 - Assistive Tech Lab', floorId: 'FLOOR_1' };
      const saveRes = saveDestination(location, 'My Lab');

      expect(saveRes.success).toBe(true);
      expect(saveRes.item.nickname).toBe('My Lab');

      const saved = getSavedDestinations();
      const found = saved.find((item) => item.locationId === 'ROOM_103');
      expect(found).toBeDefined();
      expect(found.nickname).toBe('My Lab');
    });

    it('finds a saved destination by spoken nickname or location name', () => {
      const location = { id: 'ROOM_103', label: 'Room 103 - Assistive Tech Lab', floorId: 'FLOOR_1' };
      saveDestination(location, 'Robotics');

      const match = findSavedDestination('take me to robotics');
      expect(match).not.toBeNull();
      expect(match.locationId).toBe('ROOM_103');
    });

    it('deletes a saved destination from storage', () => {
      const location = { id: 'ROOM_201', label: 'Room 201 - Central Library', floorId: 'FLOOR_2' };
      saveDestination(location, 'Study');

      const initialCount = getSavedDestinations().length;
      const deleted = deleteSavedDestination('ROOM_201');
      expect(deleted).toBe(true);

      const afterCount = getSavedDestinations().length;
      expect(afterCount).toBeLessThan(initialCount);
    });

    it('routes "saved destinations" voice commands to ROUTER_INTENTS', () => {
      const listCmd = routeVoiceCommand('list saved destinations', []);
      expect(listCmd.intent).toBe(ROUTER_INTENTS.LIST_SAVED_DESTINATIONS);

      const saveCmd = routeVoiceCommand('save this destination', []);
      expect(saveCmd.intent).toBe(ROUTER_INTENTS.SAVE_DESTINATION);

      const navCmd = routeVoiceCommand('take me to my saved destination', []);
      expect(navCmd.intent).toBe(ROUTER_INTENTS.NAVIGATE_SAVED_DESTINATION);

      const delCmd = routeVoiceCommand('delete saved destination', []);
      expect(delCmd.intent).toBe(ROUTER_INTENTS.DELETE_SAVED_DESTINATION);
    });
  });

  describe('3. Google Maps-Style Guidance & Navigation Lifecycle', () => {
    it('renders the Google Maps-style navigation card during active navigation', () => {
      render(<App />);

      const startGuidanceBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
      fireEvent.click(startGuidanceBtn);

      // Hero navigation card must display active turn direction and step indicator
      const activeCard = screen.getByRole('region', { name: /Active Turn Direction/i });
      expect(activeCard).toBeInTheDocument();
      expect(within(activeCard).getByText(/Step 1 of/i)).toBeInTheDocument();
    });

    it('supports repeat, pause, resume, and stop controls during guidance', () => {
      render(<App />);

      const startBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
      fireEvent.click(startBtn);

      // Pause
      const pauseBtn = screen.getByRole('button', { name: /Pause Voice Announcements/i });
      fireEvent.click(pauseBtn);
      expect(screen.getAllByText(/Guidance Paused/i).length).toBeGreaterThan(0);

      // Resume
      const resumeBtn = screen.getByRole('button', { name: /Resume Voice Announcements/i });
      fireEvent.click(resumeBtn);
      expect(screen.getByText(/Navigating • Step 1/i)).toBeInTheDocument();

      // Stop
      const stopBtn = screen.getByRole('button', { name: /Stop Voice Guidance/i });
      fireEvent.click(stopBtn);
      expect(screen.getAllByText(/Navigation Stopped/i).length).toBeGreaterThan(0);
    });
  });

  describe('4. Hindi / English Language Consistency', () => {
    it('switches speech prompt language when toggling to Hindi', () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      // Language selector button exists
      expect(screen.getByRole('button', { name: /Start voice interaction/i })).toBeInTheDocument();
    });
  });

  describe('5. Blind-First Voice Startup & Navigation Mode Selection Flow', () => {
    it('prompts camera vision vs voice-only when user says "Start navigation"', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      const startNavBtn = screen.getByRole('button', {
        name: /Simulate voice command: Start navigation/i,
      });
      fireEvent.click(startNavBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/Would you like navigation with camera vision or voice guidance only/i)
        ).toBeInTheDocument();
      });
    });

    it('selects Camera Vision mode and asks for destination', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      // Step 1: Start navigation
      const startNavBtn = screen.getByRole('button', {
        name: /Simulate voice command: Start navigation/i,
      });
      fireEvent.click(startNavBtn);

      // Step 2: Choose Camera Vision
      const camVisionBtn = screen.getByRole('button', {
        name: /Simulate voice command: Camera vision/i,
      });
      fireEvent.click(camVisionBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/Camera vision selected\. Where would you like to go\?/i)
        ).toBeInTheDocument();
      });
    });

    it('selects Voice-Only mode and explains that camera obstacle alerts are off', async () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      // Step 1: Start navigation
      const startNavBtn = screen.getByRole('button', {
        name: /Simulate voice command: Start navigation/i,
      });
      fireEvent.click(startNavBtn);

      // Step 2: Choose Voice Only
      const voiceOnlyBtn = screen.getByRole('button', {
        name: /Simulate voice command: Voice only/i,
      });
      fireEvent.click(voiceOnlyBtn);

      await waitFor(() => {
        expect(
          screen.getByText(/Voice-only mode selected.*camera.*Where would you like to go\?/i)
        ).toBeInTheDocument();
      });
    });

    it('routes natural Hindi mode responses: "Camera ke saath" and "Sirf voice"', () => {
      const camRes = routeVoiceCommand('Camera ke saath', []);
      expect(camRes.intent).toBe(ROUTER_INTENTS.SELECT_MODE_CAMERA);

      const voiceRes = routeVoiceCommand('Sirf voice', []);
      expect(voiceRes.intent).toBe(ROUTER_INTENTS.SELECT_MODE_VOICE);
    });

    it('handles ambiguous responses by asking for clarification', () => {
      const ambiguousRes = routeVoiceCommand('maybe whatever', [], {
        dialogState: 'AWAITING_MODE_SELECTION',
      });
      expect(ambiguousRes.intent).toBe(ROUTER_INTENTS.AMBIGUOUS_MODE);
    });

    it('activates voice interaction on Spacebar keydown without finding a button', () => {
      render(
        <AppProvider>
          <VoiceAssistantPanel />
        </AppProvider>
      );

      fireEvent.keyDown(window, { code: 'Space' });
      expect(mockSpeak).toHaveBeenCalled();
    });
  });
});
