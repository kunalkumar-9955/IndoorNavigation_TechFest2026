import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { validateTurnCommand } from '../utils/pathInstructions';
import { AppProvider } from '../context/AppContext';
import { NavigationControlHero } from '../components/NavigationControlHero';
import { RecentAnnouncementsLog } from '../components/RecentAnnouncementsLog';
import { CameraVisionPanel } from '../components/CameraVisionPanel';

describe('Phase 4 Master Update: Turn Validation, Camera Vision & 21st.dev UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Junction Turn Command Validation (Part A4)', () => {
    const mockStepRight = {
      stepIndex: 1,
      instruction: 'Turn right into North Corridor',
      turnDirection: 'right',
      landmark: 'Water Cooler on right',
      locationLabel: 'Corridor Junction',
      nextLocationLabel: 'Room 103',
      distanceMeters: 14,
    };

    const mockStepStraight = {
      stepIndex: 0,
      instruction: 'Proceed forward along main hallway',
      turnDirection: 'straight',
      locationLabel: 'Main Hallway',
      nextLocationLabel: 'North Junction',
      distanceMeters: 20,
    };

    it('rejects turn command if navigation is not actively running', () => {
      const result = validateTurnCommand('right', {
        navigationState: 'IDLE',
        currentStep: null,
      });
      expect(result.isValid).toBe(false);
      expect(result.message).toMatch(/navigation is active/i);
    });

    it('demands checkpoint scan if user position is unverified or uncertain', () => {
      const result = validateTurnCommand('right', {
        navigationState: 'NAVIGATING',
        currentStep: mockStepRight,
        currentCheckpointLocation: null,
      });
      expect(result.isValid).toBe(false);
      expect(result.message).toMatch(/scan a QR checkpoint/i);
    });

    it('validates a correct right turn at a verified junction', () => {
      const result = validateTurnCommand('right', {
        navigationState: 'NAVIGATING',
        currentStep: mockStepRight,
        currentCheckpointLocation: { id: 'CP_101', label: 'Corridor Junction' },
        language: 'en',
      });
      expect(result.isValid).toBe(true);
      expect(result.message).toMatch(/Right turn confirmed/i);
    });

    it('detects conflict when user asks for left turn but route requires right turn', () => {
      const result = validateTurnCommand('left', {
        navigationState: 'NAVIGATING',
        currentStep: mockStepRight,
        currentCheckpointLocation: { id: 'CP_101', label: 'Corridor Junction' },
        language: 'en',
      });
      expect(result.isValid).toBe(false);
      expect(result.message).toMatch(/Turning left conflicts with your mapped route/i);
      expect(result.message).toMatch(/requires turning right/i);
    });

    it('explains corridor continuation when user requests turn where route continues straight', () => {
      const result = validateTurnCommand('right', {
        navigationState: 'NAVIGATING',
        currentStep: mockStepStraight,
        currentCheckpointLocation: { id: 'CP_101', label: 'Main Hallway' },
        language: 'en',
      });
      expect(result.isValid).toBe(false);
      expect(result.message).toMatch(/route continues straight ahead/i);
    });

    it('supports Hindi turn validation responses', () => {
      const result = validateTurnCommand('right', {
        navigationState: 'NAVIGATING',
        currentStep: mockStepRight,
        currentCheckpointLocation: { id: 'CP_101', label: 'Corridor Junction' },
        language: 'hi',
      });
      expect(result.isValid).toBe(true);
      expect(result.message).toMatch(/सही मोड़/i);
    });
  });

  describe('2. NavigationControlHero Component (21st.dev Premium Redesign)', () => {
    it('renders building, floor, verified position, and selected destination', () => {
      render(
        <AppProvider>
          <NavigationControlHero />
        </AppProvider>
      );

      expect(screen.getByText(/Campus Innovation Hub/i)).toBeInTheDocument();
      expect(screen.getByText(/Ground Floor/i)).toBeInTheDocument();
      expect(screen.getByText(/Last Verified Position/i)).toBeInTheDocument();
      expect(screen.getByText(/Selected Destination/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Start navigation route/i })).toBeInTheDocument();
    });
  });

  describe('3. RecentAnnouncementsLog Component', () => {
    it('renders recent announcements log with replay controls', () => {
      render(
        <AppProvider>
          <RecentAnnouncementsLog />
        </AppProvider>
      );

      expect(screen.getByText(/Spoken Announcements Log/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Recent announcements feed/i)).toBeInTheDocument();

      // Check replay button
      const replayButtons = screen.getAllByRole('button', { name: /Replay announcement/i });
      expect(replayButtons.length).toBeGreaterThan(0);
      fireEvent.click(replayButtons[0]);
    });
  });

  describe('4. Camera Hardware Coordination & Spatial Regions HUD', () => {
    it('renders camera mode switcher with Object Vision, QR Scanner, and Camera Off modes', () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      expect(screen.getByRole('group', { name: /Camera Hardware Mode Switcher/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Object Vision Mode/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /QR Scanner Mode/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Camera Off/i })).toBeInTheDocument();

      // Repeat Alert button
      expect(screen.getByRole('button', { name: /Repeat latest obstacle alert/i })).toBeInTheDocument();
    });
  });
});
