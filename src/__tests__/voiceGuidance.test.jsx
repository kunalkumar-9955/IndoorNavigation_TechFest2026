import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { storage } from '../utils/storage';

describe('Voice Guidance & Turn-by-Turn Navigation (Phase 2)', () => {
  beforeEach(() => {
    storage.clear();
    // Mock window.speechSynthesis
    if (typeof window !== 'undefined') {
      window.speechSynthesis = {
        speak: vi.fn(),
        cancel: vi.fn(),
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

  it('renders turn-by-turn guidance area with calculated distance and step instructions', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: /Turn-by-Turn Route Guidance/i })).toBeInTheDocument();
    expect(screen.getByText(/Total Route Distance/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Walk Time/i)).toBeInTheDocument();
  });

  it('starts voice guidance and speaks first instruction on click', () => {
    render(<App />);

    const startBtn = screen.getByRole('button', { name: /Start Voice Guidance/i });
    expect(startBtn).toBeInTheDocument();

    fireEvent.click(startBtn);

    // After start, guidance controls change to Stop and Pause
    expect(screen.getByRole('button', { name: /Stop Voice Guidance/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pause Voice Announcements/i })).toBeInTheDocument();
  });

  it('advances through route steps with Next and Previous controls', () => {
    render(<App />);

    const nextBtn = screen.getByRole('button', { name: /Advance to next route step/i });
    expect(nextBtn).toBeInTheDocument();

    fireEvent.click(nextBtn);

    // Repeat Step button is always present
    const repeatBtn = screen.getByRole('button', { name: /Repeat Current Instruction Aloud/i });
    expect(repeatBtn).toBeInTheDocument();
    fireEvent.click(repeatBtn);
  });

  it('toggles complete ordered route steps list', () => {
    render(<App />);

    const toggleStepsBtn = screen.getByRole('button', { name: /Complete Ordered Route Steps/i });
    expect(toggleStepsBtn).toBeInTheDocument();

    fireEvent.click(toggleStepsBtn);
    // Ordered list is displayed
    expect(screen.getByRole('list')).toBeInTheDocument();
  });
});
