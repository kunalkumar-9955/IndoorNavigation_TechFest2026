import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import { storage } from '../utils/storage';
import { t, formatInstructionText, SUPPORTED_LANGUAGES, TRANSLATIONS } from '../utils/i18n';
import fs from 'fs';
import path from 'path';

const manifestPath = path.resolve(__dirname, '../../public/manifest.webmanifest');
const manifestData = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

describe('Multilingual Scaffolding & PWA Integration (Phase 4)', () => {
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
        getVoices: vi.fn(() => [
          { lang: 'en-US', name: 'English Voice' },
          { lang: 'hi-IN', name: 'Hindi Voice' },
        ]),
      };
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.rate = 1.0;
        this.volume = 1.0;
        this.lang = 'en-US';
      };
    }
  });

  it('validates supported languages and key dictionaries in i18n', () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(['en', 'hi']);
    expect(TRANSLATIONS.en.appTitle).toBeDefined();
    expect(TRANSLATIONS.hi.appTitle).toBeDefined();
    expect(t('onlineStatus', 'en')).toBe('Online');
    expect(t('onlineStatus', 'hi')).toBe('ऑनलाइन');
  });

  it('translates directional guidance instructions into Hindi accurately', () => {
    const turnRightStep = {
      locationLabel: 'Main Corridor',
      nextLocationLabel: 'Room 101',
      distanceMeters: 14.5,
      instructionText: 'At Main Corridor, turn right. Proceed 14.5 meters to Room 101.',
      isArrival: false,
    };
    const translated = formatInstructionText(turnRightStep, 'hi');
    expect(translated).toContain('दाएं मुड़ें');
    expect(translated).toContain('Main Corridor');
    expect(translated).toContain('Room 101');
    expect(translated).toContain('14.5');

    const arrivalStep = {
      locationLabel: 'Room 103',
      instructionText: 'You have arrived at your destination: Room 103.',
      isArrival: true,
    };
    const translatedArrival = formatInstructionText(arrivalStep, 'hi');
    expect(translatedArrival).toContain('आप अपने गंतव्य पर पहुंच गए हैं');
  });

  it('renders online network status badge by default in Header', () => {
    render(<App />);
    expect(screen.getByText(/Online/i)).toBeInTheDocument();
  });

  it('switches application language between English and Hindi via Header button', () => {
    render(<App />);

    const langBtn = screen.getByRole('button', { name: /Current language is English/i });
    expect(langBtn).toBeInTheDocument();

    fireEvent.click(langBtn);

    // Header updates to Hindi
    expect(screen.getByText(/दृष्टिबाधितों के लिए इनडोर नेविगेशन/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Current language is Hindi/i })).toBeInTheDocument();
  });

  it('allows language selection in Accessibility Settings tab', () => {
    render(<App />);

    // Switch to Settings tab
    const settingsTab = screen.getByRole('tab', { name: /Settings/i });
    fireEvent.click(settingsTab);

    // Language buttons exist
    const hindiBtn = screen.getByRole('button', { name: /हिंदी \(Hindi\)/i });
    expect(hindiBtn).toBeInTheDocument();

    fireEvent.click(hindiBtn);

    expect(screen.getByText(/दृष्टिबाधितों के लिए इनडोर नेविगेशन/i)).toBeInTheDocument();
  });

  it('verifies web app manifest has required PWA properties and icons', () => {
    expect(manifestData.name).toBe('Indoor Navigation for the Visually Impaired');
    expect(manifestData.short_name).toBe('IndoorNav');
    expect(manifestData.display).toBe('standalone');
    expect(manifestData.icons.length).toBeGreaterThan(0);
    expect(manifestData.icons[0].src).toBe('/favicon.svg');
  });
});
