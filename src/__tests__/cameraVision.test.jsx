import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import { CameraVisionPanel } from '../components/CameraVisionPanel';
import {
  estimateOpticalDistance,
  getSpatialZone,
  evaluateObstacleAlert,
  OBSTACLE_CLASSES,
} from '../utils/objectDetection';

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

// Mock mediaDevices on navigator before component mount
const mockGetUserMedia = vi.fn();
if (typeof navigator !== 'undefined') {
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      getUserMedia: mockGetUserMedia,
    },
    writable: true,
    configurable: true,
  });
}

// Mock model loading so tests run offline without downloading TFJS weights
vi.mock('../utils/objectDetection', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    loadVisionModel: vi.fn().mockResolvedValue({
      detect: vi.fn().mockResolvedValue([]),
    }),
  };
});

describe('AI Camera Vision & Obstacle Detection (Phase 4 Add-On)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUserMedia.mockReset();
  });

  describe('1. Optical Distance & Spatial Pinhole Formula Math', () => {
    it('calculates realistic optical distance for an upright human', () => {
      const frameH = 480;
      // Person height prior = 1.7m. If bbox is 200px tall in 480px frame:
      // f_px = 480 * 0.866 ≈ 415.68. d ≈ (415.68 * 1.7) / 200 ≈ 3.53m -> rounded to 3.5m
      const dist = estimateOpticalDistance('person', 200, frameH);
      expect(dist).toBeGreaterThan(1.0);
      expect(dist).toBeLessThan(5.0);
      expect(typeof dist).toBe('number');
    });

    it('calculates optical distance for chair and backpack using their calibrated height priors', () => {
      const frameH = 480;
      const chairDist = estimateOpticalDistance('chair', 180, frameH);
      expect(chairDist).toBeGreaterThan(0.5);
      expect(chairDist).toBeLessThan(4.0);

      const bagDist = estimateOpticalDistance('backpack', 120, frameH);
      expect(bagDist).toBeGreaterThan(0.5);
      expect(bagDist).toBeLessThan(4.0);
    });

    it('returns null for unknown classes or bounding boxes too small to estimate', () => {
      const frameH = 480;
      // Unknown class with no known physical height prior
      expect(estimateOpticalDistance('unknown_item', 150, frameH)).toBeNull();
      // Bounding box height <= 15px (unreliable distance estimation)
      expect(estimateOpticalDistance('person', 12, frameH)).toBeNull();
      // Zero or missing bbox height
      expect(estimateOpticalDistance('person', 0, frameH)).toBeNull();
    });

    it('correctly maps object horizontal positions to left, center, and right zones', () => {
      const frameW = 640;
      // Center at 100 (100/640 < 0.35) -> 'left'
      expect(getSpatialZone(50, 100, frameW)).toBe('left');
      // Center at 320 (320/640 = 0.50) -> 'center'
      expect(getSpatialZone(270, 100, frameW)).toBe('center');
      // Center at 550 (550/640 > 0.65) -> 'right'
      expect(getSpatialZone(500, 100, frameW)).toBe('right');
    });

    it('defines standard obstacle classes including person, chair, table, and backpack', () => {
      expect(OBSTACLE_CLASSES.has('person')).toBe(true);
      expect(OBSTACLE_CLASSES.has('chair')).toBe(true);
      expect(OBSTACLE_CLASSES.has('dining table')).toBe(true);
      expect(OBSTACLE_CLASSES.has('table')).toBe(true);
      expect(OBSTACLE_CLASSES.has('backpack')).toBe(true);
      expect(OBSTACLE_CLASSES.has('suitcase')).toBe(true);
    });
  });

  describe('2. Obstacle Alert Evaluation & Multi-Language Phrasing', () => {
    it('returns null alert when no detections are present', () => {
      const alert = evaluateObstacleAlert([], 'en');
      expect(alert).toBeNull();
    });

    it('flags close obstacles (<= 1.2m) as danger with cautious spoken guidance', () => {
      const detections = [
        {
          class: 'chair',
          score: 0.9,
          bbox: [200, 100, 100, 200],
          zone: 'center',
          distance: 1.1,
        },
      ];
      const alert = evaluateObstacleAlert(detections, 'en');
      expect(alert).not.toBeNull();
      expect(alert.alertLevel).toBe('danger');
      expect(alert.spokenText).toContain('Chair detected');
      expect(alert.spokenText).toContain('1.1');
    });

    it('generates Hindi guidance for visually impaired users when Hindi is active', () => {
      const detections = [
        {
          class: 'person',
          score: 0.88,
          bbox: [200, 80, 120, 280],
          zone: 'center',
          distance: 1.6,
        },
      ];
      const alert = evaluateObstacleAlert(detections, 'hi');
      expect(alert).not.toBeNull();
      expect(alert.spokenText).toContain('व्यक्ति');
      expect(alert.spokenText).toContain('सामने');
    });

    it('sorts obstacles by distance so closest threat is announced first', () => {
      const detections = [
        { class: 'dining table', score: 0.85, bbox: [0, 0, 100, 100], zone: 'right', distance: 3.5 },
        { class: 'backpack', score: 0.92, bbox: [200, 200, 50, 50], zone: 'center', distance: 0.9 },
      ];
      const alert = evaluateObstacleAlert(detections, 'en');
      expect(alert.targetClass).toBe('backpack');
      expect(alert.alertLevel).toBe('danger');
    });
  });

  describe('3. CameraVisionPanel Component Rendering & Controls', () => {
    it('renders the Vision Panel with initial state, start button, and optical distance notice', () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      expect(screen.getByRole('heading', { name: /AI Camera Vision & Obstacle Awareness/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Start AI Camera Vision and Obstacle Detection/i })).toBeInTheDocument();
      expect(screen.getByText(/AI Camera Vision Inactive/i)).toBeInTheDocument();
      expect(screen.getByText(/Local Edge AI & Calibrated Optical Distance Model/i)).toBeInTheDocument();
    });

    it('renders synthetic demo buttons and updates detections and overlay when clicked', async () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      const demoBtn = screen.getByRole('button', { name: /Hallway: Chair & Floor Backpack/i });
      fireEvent.click(demoBtn);

      await waitFor(() => {
        expect(screen.getByText(/Detected Objects in Camera Field \(2\)/i)).toBeInTheDocument();
      });

      expect(screen.getAllByText(/chair/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/backpack/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/⚠️ Potential Obstacle/i).length).toBeGreaterThanOrEqual(1);
    });

    it('allows toggling mute for obstacle voice warnings', () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      const muteBtn = screen.getByRole('button', { name: /Mute obstacle voice warnings/i });
      expect(muteBtn).toHaveTextContent(/Voice Alerts: Spoken/i);

      fireEvent.click(muteBtn);
      expect(screen.getByRole('button', { name: /Unmute obstacle voice warnings/i })).toHaveTextContent(/Voice Alerts: Muted/i);
    });

    it('allows changing announcement cooldown duration', () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      const select = screen.getByRole('combobox', { name: /Obstacle announcement cooldown duration/i });
      expect(select).toHaveValue('4');

      fireEvent.change(select, { target: { value: '2' } });
      expect(select).toHaveValue('2');
    });

    it('displays error when camera permissions are denied or camera is unavailable', async () => {
      mockGetUserMedia.mockRejectedValue(new Error('Permission denied'));

      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      const startBtn = screen.getByRole('button', { name: /Start AI Camera Vision and Obstacle Detection/i });
      fireEvent.click(startBtn);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/Camera Vision Error: Permission denied/i)).toBeInTheDocument();
      });
    });

    it('shows clear pathway status for clear hallway simulation', async () => {
      render(
        <AppProvider>
          <CameraVisionPanel />
        </AppProvider>
      );

      const clearBtn = screen.getByRole('button', { name: /Clear Pathway: No Obstacles Detected/i });
      fireEvent.click(clearBtn);

      await waitFor(() => {
        expect(screen.getByText(/No objects currently detected in camera view/i)).toBeInTheDocument();
      });
    });
  });
});
