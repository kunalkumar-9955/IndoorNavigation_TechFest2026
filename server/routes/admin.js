/**
 * Administrator API Routes for Release Management
 * All mutation endpoints are strictly guarded by requireAdmin middleware.
 */

import express from 'express';
import multer from 'multer';
import { db } from '../services/db.js';
import { dropboxService } from '../services/dropboxService.js';
import { validateReleaseMetadata } from '../schemas/releaseMetadata.js';
import { validateAdminLogin, createAdminToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Configure Multer for in-memory upload handling to stream directly to Dropbox / hash calculation
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max APK size
  },
  fileFilter: (req, file, cb) => {
    if (file.originalname.endsWith('.apk') || file.mimetype === 'application/vnd.android.package-archive') {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Android APK (.apk) packages are permitted.'));
    }
  },
});

// 1. Admin Authentication Login
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!validateAdminLogin(username, password)) {
    db.createAuditLog({
      action: 'ADMIN_LOGIN_FAILED',
      adminUser: username || 'unknown',
      details: { reason: 'Incorrect username or password' },
      ip: req.ip || req.connection?.remoteAddress,
    });
    return res.status(401).json({
      error: 'Invalid Credentials',
      message: 'The username or password provided is incorrect.',
    });
  }

  const token = createAdminToken(username);
  db.createAuditLog({
    action: 'ADMIN_LOGIN_SUCCESS',
    adminUser: username,
    details: { message: 'Authenticated successfully' },
    ip: req.ip || req.connection?.remoteAddress,
  });

  return res.json({
    success: true,
    token,
    user: {
      username,
      role: 'admin',
    },
    expiresIn: 43200, // 12 hours
  });
});

// 2. Integration Diagnostic Status
router.get('/status', requireAdmin, (req, res) => {
  const dropboxStatus = dropboxService.getIntegrationStatus();
  const allReleases = db.getAllReleases();
  const auditLogs = db.getAllAuditLogs();

  res.json({
    serverTime: new Date().toISOString(),
    dropbox: dropboxStatus,
    stats: {
      totalReleases: allReleases.length,
      publishedReleases: allReleases.filter((r) => r.status === 'published').length,
      totalAuditEntries: auditLogs.length,
    },
  });
});

// 3. Get All Releases
router.get('/releases', requireAdmin, (req, res) => {
  const releases = db.getAllReleases();
  res.json({
    releases,
  });
});

// 4. Upload and Publish APK Release
router.post('/releases/upload', requireAdmin, upload.single('apk'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Missing File', message: 'An .apk file must be provided.' });
    }

    const {
      applicationId = 'com.kunal.microsofttechfest2026',
      versionName,
      versionCode,
      releaseChannel = 'stable',
      minSupportedVersionCode = '1',
      isMandatory = false,
      changelog,
      publishImmediately = false,
    } = req.body;

    const validation = validateReleaseMetadata({
      applicationId,
      versionName,
      versionCode,
      releaseChannel,
      minSupportedVersionCode,
      isMandatory,
      changelog,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        error: 'Validation Failed',
        errors: validation.errors,
      });
    }

    // Check for duplicate version code on same channel
    const existing = db.getAllReleases().find(
      (r) => r.versionCode === Number(versionCode) && r.releaseChannel === releaseChannel
    );
    if (existing) {
      return res.status(409).json({
        error: 'Duplicate Version Code',
        message: `Version code ${versionCode} already exists for channel '${releaseChannel}'. Please increment versionCode.`,
      });
    }

    // Calculate baseUrl for local link generation
    const protocol = req.protocol;
    const host = req.get('host');
    const baseUrl = `${protocol}://${host}`;

    // Upload to Dropbox or local mock staging
    const uploadResult = await dropboxService.uploadReleaseApk({
      fileBuffer: req.file.buffer,
      fileName: req.file.originalname,
      baseUrl,
    });

    const shouldPublish = String(publishImmediately) === 'true';

    // If publishing immediately, mark other published versions on this channel as archived
    if (shouldPublish) {
      db.getAllReleases()
        .filter((r) => r.releaseChannel === releaseChannel && r.status === 'published')
        .forEach((oldR) => {
          db.updateRelease(oldR.id, { status: 'archived' });
        });
    }

    const newRelease = {
      id: `rel_${Date.now()}_${versionCode}`,
      applicationId,
      versionName,
      versionCode: Number(versionCode),
      releaseChannel,
      minSupportedVersionCode: Number(minSupportedVersionCode),
      isMandatory: String(isMandatory) === 'true',
      changelog: typeof changelog === 'string' ? changelog.split('\n').filter(Boolean) : changelog,
      apkFileName: req.file.originalname,
      downloadUrl: uploadResult.downloadUrl,
      sha256: uploadResult.sha256,
      fileSize: uploadResult.fileSize,
      storageProvider: uploadResult.storageProvider,
      isMockStorage: uploadResult.isMock,
      status: shouldPublish ? 'published' : 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      publishedAt: shouldPublish ? new Date().toISOString() : null,
      createdBy: req.adminUser,
    };

    db.createRelease(newRelease);

    db.createAuditLog({
      action: shouldPublish ? 'RELEASE_UPLOAD_AND_PUBLISHED' : 'RELEASE_UPLOADED_DRAFT',
      adminUser: req.adminUser,
      targetReleaseId: newRelease.id,
      versionName: newRelease.versionName,
      details: {
        versionCode: newRelease.versionCode,
        channel: newRelease.releaseChannel,
        sha256: newRelease.sha256,
        storageProvider: uploadResult.storageProvider,
      },
      ip: req.ip || req.connection?.remoteAddress,
    });

    return res.status(201).json({
      success: true,
      message: `Release ${versionName} (${versionCode}) successfully processed.`,
      release: newRelease,
      storageNotice: uploadResult.notice || null,
    });
  } catch (err) {
    console.error('Release upload failure:', err);
    return res.status(500).json({
      error: 'Upload Failed',
      message: err.message || 'Internal server error while processing APK release.',
    });
  }
});

// 5. Change Publication Status (Publish or Unpublish)
router.post('/releases/:id/publish', requireAdmin, (req, res) => {
  const { id } = req.params;
  const target = db.getReleaseById(id);

  if (!target) {
    return res.status(404).json({ error: 'Not Found', message: 'Release not found.' });
  }

  // Unpublish current active on same channel
  db.getAllReleases()
    .filter((r) => r.releaseChannel === target.releaseChannel && r.status === 'published' && r.id !== id)
    .forEach((oldR) => {
      db.updateRelease(oldR.id, { status: 'archived' });
    });

  const updated = db.updateRelease(id, {
    status: 'published',
    publishedAt: new Date().toISOString(),
  });

  db.createAuditLog({
    action: 'RELEASE_PUBLISHED',
    adminUser: req.adminUser,
    targetReleaseId: id,
    versionName: target.versionName,
    details: { channel: target.releaseChannel, versionCode: target.versionCode },
    ip: req.ip || req.connection?.remoteAddress,
  });

  res.json({
    success: true,
    message: `Release ${target.versionName} is now active on channel '${target.releaseChannel}'.`,
    release: updated,
  });
});

// 6. Rollback Release
router.post('/releases/:id/rollback', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { reason = 'Manual administrator rollback' } = req.body || {};

  const result = db.rollbackRelease(id, reason, req.adminUser);

  if (!result) {
    return res.status(404).json({ error: 'Not Found', message: 'Release record not found.' });
  }

  res.json({
    success: true,
    message: `Release ${result.rolledBack.versionName} rolled back successfully.`,
    rolledBackRelease: result.rolledBack,
    currentActiveRelease: result.activeNow,
  });
});

// 7. Get Audit Log
router.get('/audit-logs', requireAdmin, (req, res) => {
  const logs = db.getAllAuditLogs();
  res.json({
    logs,
  });
});

export default router;
