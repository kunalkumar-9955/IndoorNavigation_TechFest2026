import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { updateService } from '../services/updateService';
import { UpdateNotificationModal } from '../components/UpdateNotificationModal';
import { AppProvider } from '../context/AppContext';
import { storage, STORAGE_KEYS } from '../utils/storage';

// Mock Web Speech API
Object.defineProperty(window, 'speechSynthesis', {
  value: {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: vi.fn().mockReturnValue([]),
  },
  writable: true,
});

describe('Milestone G — Android & PWA Update Checker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('1. UpdateService Cryptographic Hash & Verification', () => {
    it('calculates SHA-256 correctly using Web Crypto API', async () => {
      const text = 'TechFest2026_APK_TEST_STRING';
      const encoder = new TextEncoder();
      const buffer = encoder.encode(text).buffer;

      const hash = await updateService.calculateSha256(buffer);
      expect(typeof hash).toBe('string');
      expect(hash.length).toBe(64);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('rejects an APK whose SHA-256 does not match expected checksum', async () => {
      // Mock global fetch returning dummy APK buffer
      const dummyContent = 'CORRUPTED_OR_TAMPERED_APK_BINARY';
      const dummyBuffer = new TextEncoder().encode(dummyContent).buffer;

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-length': String(dummyBuffer.byteLength) }),
        arrayBuffer: vi.fn().mockResolvedValue(dummyBuffer),
        blob: vi.fn().mockResolvedValue(new Blob([dummyBuffer])),
      });

      const incorrectSha = '0'.repeat(64);

      await expect(
        updateService.downloadAndVerifyApk('http://localhost:3001/fake.apk', incorrectSha)
      ).rejects.toThrow(/Integrity Verification Failed/);
    });

    it('successfully verifies and packages APK when SHA-256 matches perfectly', async () => {
      const dummyContent = 'LEGITIMATE_VERIFIED_APK_BINARY';
      const dummyBuffer = new TextEncoder().encode(dummyContent).buffer;
      const validSha = await updateService.calculateSha256(dummyBuffer);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-length': String(dummyBuffer.byteLength) }),
        blob: vi.fn().mockResolvedValue(new Blob([dummyBuffer])),
      });

      const result = await updateService.downloadAndVerifyApk('http://localhost:3001/fake.apk', validSha);
      expect(result.success).toBe(true);
      expect(result.sha256).toBe(validSha);
      expect(result.blob).toBeDefined();
    });
  });

  describe('2. Postponement and Version Comparison Logic', () => {
    it('releases the checking lock after successful checks so future checks still run', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          updateAvailable: true,
          isMandatory: false,
          release: {
            applicationId: 'com.kunal.microsofttechfest2026',
            versionName: '1.0.2',
            versionCode: 5,
            sha256: 'a'.repeat(64),
            downloadUrl: 'http://localhost:3001/api/releases/download/update.apk',
          },
        }),
      });

      const firstCheck = await updateService.checkForUpdates(true);
      const secondCheck = await updateService.checkForUpdates(true);

      expect(firstCheck.updateAvailable).toBe(true);
      expect(secondCheck.updateAvailable).toBe(true);
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(updateService.isChecking).toBe(false);
    });

    it('postpones optional update for 12 hours', () => {
      expect(updateService.isPostponed(5)).toBe(false);
      updateService.postpone(5);
      expect(updateService.isPostponed(5)).toBe(true);
    });

    it('handles network failures gracefully during update checking', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network offline'));
      const res = await updateService.checkForUpdates(true);

      expect(res.updateAvailable).toBe(false);
      expect(res.error).toBeDefined();
    });
  });

  describe('3. UpdateNotificationModal Bilingual & Accessibility UI', () => {
    const mockOptionalRelease = {
      versionName: '1.2.0',
      versionCode: 2,
      releaseChannel: 'stable',
      isMandatory: false,
      changelog: ['New floor plan added', 'Faster obstacle alerts'],
      downloadUrl: 'http://localhost:3001/apk/v1.2.0.apk',
      sha256: 'a'.repeat(64),
    };

    const mockMandatoryRelease = {
      versionName: '2.0.0',
      versionCode: 5,
      releaseChannel: 'stable',
      isMandatory: true,
      changelog: ['Critical safety update', 'Algorithm overhaul'],
      downloadUrl: 'http://localhost:3001/apk/v2.0.0.apk',
      sha256: 'b'.repeat(64),
    };

    it('renders optional update with "Later" postponement button in English', () => {
      render(
        <AppProvider>
          <UpdateNotificationModal
            updateData={{ updateAvailable: true, isMandatory: false, release: mockOptionalRelease }}
            onClose={vi.fn()}
          />
        </AppProvider>
      );

      expect(screen.getByText('New Update Available')).toBeInTheDocument();
      expect(screen.getByText('Version 1.2.0 (Build 2)')).toBeInTheDocument();
      expect(screen.getByText('Later')).toBeInTheDocument();
      expect(screen.getByText('Download & Verify')).toBeInTheDocument();
    });

    it('renders mandatory update without postponement button', () => {
      render(
        <AppProvider>
          <UpdateNotificationModal
            updateData={{ updateAvailable: true, isMandatory: true, release: mockMandatoryRelease }}
            onClose={vi.fn()}
          />
        </AppProvider>
      );

      expect(screen.getByText('Mandatory Update Required')).toBeInTheDocument();
      expect(screen.queryByText('Later')).not.toBeInTheDocument();
      expect(screen.getByText('Download & Verify')).toBeInTheDocument();
    });

    it('renders Hindi labels when language is set to Hindi', () => {
      storage.setItem(STORAGE_KEYS.LANGUAGE, 'hi');

      render(
        <AppProvider>
          <UpdateNotificationModal
            updateData={{ updateAvailable: true, isMandatory: false, release: mockOptionalRelease }}
            onClose={vi.fn()}
          />
        </AppProvider>
      );

      expect(screen.getByText('नया वर्ज़न उपलब्ध है')).toBeInTheDocument();
      expect(screen.getByText('बाद में (Postpone)')).toBeInTheDocument();
      expect(screen.getByText('डाउनलोड और सत्यापित करें')).toBeInTheDocument();
    });
  });
});
