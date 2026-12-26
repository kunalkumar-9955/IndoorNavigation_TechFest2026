/**
 * Administrator API Routes for Release Management
 * All mutation endpoints are strictly guarded by requireAdmin middleware.
 */

import express from 'express';
import multer from 'multer';
import { db } from '../services/db.js';
import { dropboxService } from '../services/dropboxService.js';
import { inspectApk } from '../services/apkMetadata.js';
import { validateReleaseMetadata } from '../schemas/releaseMetadata.js';
import { validateAdminLogin, createAdminToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

function getManagedReleases() {
  return db.getAllReleases().filter((release) => !String(release.id).startsWith('test_'));
}

function getHighestVersionCode(releases = getManagedReleases()) {
  return releases.reduce(
    (highest, release) => Math.max(highest, Number(release.versionCode) || 0),
    0
  );
}

// Configure Multer for in-memory upload handling to stream directly to Dropbox / hash calculation
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max APK size
  },
  fileFilter: (req, file, cb) => {
    if (/\.apk$/i.test(file.originalname) || file.mimetype === 'application/vnd.android.package-archive') {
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
  const allReleases = getManagedReleases();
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
  const releases = getManagedReleases();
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

    const highestKnownCode = getHighestVersionCode();
    if (Number(versionCode) <= highestKnownCode) {
      return res.status(409).json({
        error: 'Invalid Version Code',
        message: `Version code ${versionCode} must be higher than the highest known Android version code ${highestKnownCode}, including releases on other channels and rolled-back releases.`,
      });
    }
    const expectedApplicationId = process.env.APPLICATION_ID || 'com.kunal.microsofttechfest2026';
    if (applicationId !== expectedApplicationId) {
      return res.status(400).json({
        error: 'Application ID Mismatch',
        message: `The APK metadata applicationId must match this build: ${expectedApplicationId}.`,
      });
    }
    let apkMetadata;
    try {
      apkMetadata = inspectApk(req.file.buffer);
    } catch (error) {
      return res.status(422).json({
        error: 'APK Inspection Failed',
        message: error.message,
      });
    }
    if (
      apkMetadata.applicationId !== applicationId ||
      apkMetadata.versionName !== versionName ||
      apkMetadata.versionCode !== Number(versionCode)
    ) {
      return res.status(422).json({
        error: 'APK Metadata Mismatch',
        message: `Uploaded APK is ${apkMetadata.applicationId} ${apkMetadata.versionName} (code ${apkMetadata.versionCode}), but release metadata declares ${applicationId} ${versionName} (code ${versionCode}).`,
      });
    }

    // Calculate baseUrl for local link generation
    const protocol = req.protocol;
    const host = req.get('host');
    const baseUrl = `${protocol}://${host}`;

    if (process.env.NODE_ENV === 'production' && !dropboxService.isConfigured()) {
      return res.status(503).json({
        error: 'Cloud Upload Unavailable',
        message: 'Production release uploads require Dropbox credentials. Local staging is not permitted in production.',
      });
    }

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
      apkFileName: uploadResult.fileName,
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
  if (target.status !== 'draft') {
    return res.status(409).json({
      error: 'Release Is Not a Draft',
      message: 'Only a newly uploaded draft can be published. To roll back, build a new APK from the previous source with a higher version code.',
    });
  }
  const highestKnownCode = getHighestVersionCode();
  if (Number(target.versionCode) < highestKnownCode) {
    return res.status(409).json({
      error: 'Release Version Is Stale',
      message: `Version code ${target.versionCode} is lower than the highest known code ${highestKnownCode}; build a new rollback APK with a higher version code.`,
    });
  }
  if (!target.downloadUrl || !target.apkFileName || !target.sha256) {
    return res.status(409).json({
      error: 'Release Not Ready',
      message: 'An APK binary and SHA-256 checksum are required before publishing.',
    });
  }
  if (process.env.NODE_ENV === 'production' && target.isMockStorage) {
    return res.status(409).json({
      error: 'Cloud Storage Required',
      message: 'Production releases cannot be published from local staging. Configure Dropbox credentials.',
    });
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
  const currentRelease = db.getReleaseById(id);
  if (!currentRelease) {
    return res.status(404).json({ error: 'Not Found', message: 'Release record not found.' });
  }
  if (currentRelease.status !== 'published') {
    return res.status(409).json({
      error: 'Release Is Not Active',
      message: 'Only the currently published release can be selected for emergency rollback.',
    });
  }
  const rollbackSource = getManagedReleases()
    .filter((release) =>
      release.id !== currentRelease.id &&
      release.releaseChannel === currentRelease.releaseChannel &&
      release.applicationId === currentRelease.applicationId &&
      Number(release.versionCode) < Number(currentRelease.versionCode)
    )
    .sort((a, b) => Number(b.versionCode) - Number(a.versionCode))[0];
  if (!rollbackSource) {
    return res.status(409).json({
      error: 'No Previous Release',
      message: 'There is no earlier release to use as the source for a rollback build.',
    });
  }
  const nextVersionCode = getHighestVersionCode() + 1;
  const suggestedVersionName = `${rollbackSource.versionName}-rollback.${nextVersionCode}`;
  db.createAuditLog({
    action: 'RELEASE_ROLLBACK_BUILD_REQUESTED',
    adminUser: req.adminUser,
    targetReleaseId: currentRelease.id,
    versionName: currentRelease.versionName,
    details: {
      reason,
      rollbackSourceId: rollbackSource.id,
      rollbackSourceVersion: rollbackSource.versionName,
      requiredVersionCode: nextVersionCode,
    },
    ip: req.ip || req.connection?.remoteAddress,
  });
  res.json({
    success: true,
    message: `Build a rollback APK from ${rollbackSource.versionName} using version ${suggestedVersionName} (code ${nextVersionCode}). Android cannot install a lower version code over the current release.`,
    rollbackSource,
    nextVersionCode,
    suggestedVersionName,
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
