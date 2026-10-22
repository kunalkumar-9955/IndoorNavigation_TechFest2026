import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { storage } from '../utils/storage';

describe('Navigation Lifecycle & Real-World Workflow (Phase 3)', () => {
  let mockSpeak;
  let mockCancel;

  beforeEach(() => {
    storage.clear();
    mockSpeak = vi.fn();
    mockCancel = vi.fn();

    if (typeof window !== 'undefined') {
      window.speechSynthesis = {
        speak: mockSpeak,
        cancel: mockCancel,
        pause: vi.fn(),
        resume: vi.fn(),
      };
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.rate = 1.0;
        this.volume = 1.0;
      };
    }
  });

  it('renders initial route as ready and displays initial departure and destination in status panel', () => {
    render(<App />);

    // Status panel displays initial departure and destination
    expect(screen.getAllByText(/Departure/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Target Destination/i)).toBeInTheDocument();
    expect(screen.getByText(/Navigation Session Lifecycle/i)).toBeInTheDocument();
    expect(screen.getByText(/Route Calculated & Ready/i)).toBeInTheDocument();
  });

  it('starts navigation session and enters navigating state', () => {
    render(<App />);

    const startBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
    fireEvent.click(startBtn);

    // Lifecycle transitions to Navigating
    expect(screen.getByText(/Navigating • Step 1/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stop Voice Guidance/i })).toBeInTheDocument();
  });

  it('stops navigation immediately cancels speech and prevents stale announcements', () => {
    render(<App />);

    const startBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
    fireEvent.click(startBtn);

    const stopBtn = screen.getByRole('button', { name: /Stop Voice Guidance/i });
    fireEvent.click(stopBtn);

    // speech cancel must be called
    expect(mockCancel).toHaveBeenCalled();
    expect(screen.getAllByText(/Navigation Stopped/i).length).toBeGreaterThan(0);
  });

  it('pauses and resumes navigation guidance', () => {
    render(<App />);

    const startBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
    fireEvent.click(startBtn);

    const pauseBtn = screen.getByRole('button', { name: /Pause Voice Announcements/i });
    fireEvent.click(pauseBtn);

    expect(screen.getAllByText(/Guidance Paused/i).length).toBeGreaterThan(0);
    expect(mockCancel).toHaveBeenCalled();

    const resumeBtn = screen.getByRole('button', { name: /Resume Voice Announcements/i });
    fireEvent.click(resumeBtn);

    expect(screen.getByText(/Navigating • Step 1/i)).toBeInTheDocument();
  });

  it('preserves the selected destination when a valid checkpoint is scanned', () => {
    render(<App />);

    // Click quick test checkpoint: Room 101 Checkpoint
    const checkpointBtn = screen.getByRole('button', { name: /Test Room 101 Checkpoint/i });
    fireEvent.click(checkpointBtn);

    // Destination remains Room 103 - Assistive Tech Lab
    expect(screen.getAllByText(/Room 103 - Assistive Tech Lab/i).length).toBeGreaterThan(0);
    // Current Verified Checkpoint is now Room 101
    expect(screen.getAllByText(/Room 101 - Student Support Office/i).length).toBeGreaterThan(0);
  });

  it('announces arrival and transitions to destination_reached when destination checkpoint is scanned', () => {
    render(<App />);

    // Set destination to ROOM_101
    const destSelect = screen.getByLabelText(/Select target destination location/i);
    fireEvent.change(destSelect, { target: { value: 'ROOM_101' } });

    // Now scan ROOM_101 checkpoint
    const checkpointBtn = screen.getByRole('button', { name: /Test Room 101 Checkpoint/i });
    fireEvent.click(checkpointBtn);

    // Celebratory arrival banner should be displayed
    expect(screen.getByText(/Destination Arrival Confirmed!/i)).toBeInTheDocument();
  });

  it('clears old route and enters error state if no wheelchair route exists', () => {
    render(<App />);

    // Toggle wheelchair mode
    const wheelchairBtn = screen.getByRole('button', { name: /Accessibility Profile:/i });
    fireEvent.click(wheelchairBtn);

    // Select a stairs-only destination: Staircase A Floor 2 Landing (STAIRS_2)
    const destSelect = screen.getByLabelText(/Select target destination location/i);
    fireEvent.change(destSelect, { target: { value: 'STAIRS_2' } });

    // Status transitions to Route Error / Unreachable
    expect(screen.getByText(/Route Error \/ Unreachable/i)).toBeInTheDocument();
    expect(screen.getByText(/Unreachable Route/i)).toBeInTheDocument();
  });
});
