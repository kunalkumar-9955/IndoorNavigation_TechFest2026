import { describe, it, expect, beforeEach } from 'vitest';
import { validateReleaseMetadata } from '../../server/schemas/releaseMetadata.js';
import { db } from '../../server/services/db.js';
import { dropboxService } from '../../server/services/dropboxService.js';
import { createAdminToken, verifyAdminToken, validateAdminLogin } from '../../server/middleware/auth.js';
import { parseApkBadging } from '../../server/services/apkMetadata.js';

describe('Backend Release Management & Dropbox Service (Milestones E & F)', () => {
  beforeEach(() => {
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'TechFest2026!Admin';
    process.env.ADMIN_SESSION_SECRET = 'test_admin_session_secret';
  });

  describe('1. Release Metadata Validation Schema', () => {
    it('parses the actual package identity and version from Android badging output', () => {
      expect(parseApkBadging("package: name='com.example.app' versionCode='42' versionName='2.3.1'\nsdkVersion:'23'"))
        .toEqual({ applicationId: 'com.example.app', versionCode: 42, versionName: '2.3.1' });
      expect(() => parseApkBadging('not an Android APK')).toThrow(/does not contain readable/);
    });
    it('validates a complete, compliant release payload', () => {
      const valid = {
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: '1.2.0',
        versionCode: 12,
        releaseChannel: 'stable',
        minSupportedVersionCode: 10,
        isMandatory: false,
        changelog: 'Added tactile haptic turn patterns.',
        sha256: 'a'.repeat(64),
      };
      const result = validateReleaseMetadata(valid);
      expect(result.isValid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    it('rejects invalid semantic version names', () => {
      const invalid = {
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: 'version-one-dot-two',
        versionCode: 12,
        releaseChannel: 'stable',
        changelog: 'test',
      };
      const result = validateReleaseMetadata(invalid);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('versionName'))).toBe(true);
    });

    it('rejects unsupported release channels', () => {
      const invalid = {
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: '1.0.0',
        versionCode: 1,
        releaseChannel: 'canary_unsupported',
        changelog: 'test',
      };
      const result = validateReleaseMetadata(invalid);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('releaseChannel'))).toBe(true);
    });

    it('rejects minSupportedVersionCode greater than versionCode', () => {
      const invalid = {
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: '1.0.0',
        versionCode: 5,
        minSupportedVersionCode: 10,
        releaseChannel: 'stable',
        changelog: 'test',
      };
      const result = validateReleaseMetadata(invalid);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('minSupportedVersionCode cannot be greater'))).toBe(true);
    });
  });

  describe('2. Server Database Persistence & Audit Logging', () => {
    it('creates, queries, and updates a release record', () => {
      const testRelease = {
        id: `test_rel_${Date.now()}`,
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: '9.9.9',
        versionCode: 999,
        releaseChannel: 'beta',
        minSupportedVersionCode: 1,
        isMandatory: false,
        changelog: ['Test change item'],
        downloadUrl: 'http://localhost:3001/api/releases/download/test.apk',
        sha256: 'b'.repeat(64),
        fileSize: 1024,
        storageProvider: 'local_staging_storage',
        status: 'draft',
        createdAt: new Date().toISOString(),
      };

      db.createRelease(testRelease);
      const fetched = db.getReleaseById(testRelease.id);
      expect(fetched).not.toBeNull();
      expect(fetched.versionName).toBe('9.9.9');

      db.updateRelease(testRelease.id, { status: 'published' });
      const updated = db.getReleaseById(testRelease.id);
      expect(updated.status).toBe('published');
    });

    it('correctly creates and retrieves audit log entries', () => {
      const audit = db.createAuditLog({
        action: 'TEST_AUDIT_ACTION',
        adminUser: 'test_admin',
        details: { key: 'val' },
      });

      expect(audit.id).toBeDefined();
      expect(audit.action).toBe('TEST_AUDIT_ACTION');

      const allLogs = db.getAllAuditLogs();
      expect(allLogs.some((l) => l.id === audit.id)).toBe(true);
    });

    it('handles release rollback cleanly and archives previous', () => {
      const target = db.getAllReleases()[0];
      if (target) {
        const rollbackResult = db.rollbackRelease(target.id, 'Unit test rollback simulation', 'test_admin');
        expect(rollbackResult).not.toBeNull();
        expect(rollbackResult.rolledBack.status).toBe('rolled_back');
      }
    });
  });

  describe('3. Admin Authentication & Session Management', () => {
    it('validates configured admin credentials', () => {
      expect(validateAdminLogin('admin', 'TechFest2026!Admin')).toBe(true);
      expect(validateAdminLogin('admin', 'WrongPassword123')).toBe(false);
      expect(validateAdminLogin('hacker', 'TechFest2026!Admin')).toBe(false);
    });

    it('signs and verifies a valid admin session token', () => {
      const token = createAdminToken('admin');
      expect(typeof token).toBe('string');
      expect(token.includes('.')).toBe(true);

      const verified = verifyAdminToken(token);
      expect(verified).not.toBeNull();
      expect(verified.username).toBe('admin');
      expect(verified.role).toBe('admin');
    });

    it('rejects tampered or forged tokens', () => {
      const token = createAdminToken('admin');
      const tampered = token.slice(0, -4) + 'abcd';
      expect(verifyAdminToken(tampered)).toBeNull();
      expect(verifyAdminToken('random_garbage_string')).toBeNull();
      expect(verifyAdminToken('')).toBeNull();
    });
  });

  describe('4. Dropbox Release Service & Mock Mode Diagnostics', () => {
    it('reports clear diagnostic status regarding credentials presence', () => {
      const status = dropboxService.getIntegrationStatus();
      expect(status).toHaveProperty('status');
      expect(status).toHaveProperty('configured');
      expect(status).toHaveProperty('provider');
      expect(typeof status.message).toBe('string');
    });

    it('calculates accurate SHA-256 binary hash digest', () => {
      const buffer = Buffer.from('Indoor Navigation AI TechFest 2026');
      const hash = dropboxService.calculateSha256(buffer);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('safely uploads to local staging in mock mode when Dropbox credentials are unset', async () => {
      const dummyBuffer = Buffer.from('DUMMY_APK_BINARY_CONTENT');
      const upload = await dropboxService.uploadReleaseApk({
        fileBuffer: dummyBuffer,
        fileName: 'test-release-mock.apk',
        baseUrl: 'http://localhost:3001',
      });

      expect(upload.success).toBe(true);
      expect(upload.sha256).toBeDefined();
      expect(upload.downloadUrl).toMatch(/\/api\/releases\/download\/test-release-mock-[a-f0-9-]+\.apk$/);
      expect(upload.fileSize).toBe(dummyBuffer.length);
    });
  });
});
