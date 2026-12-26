/**
 * Public Release Distribution and Update API Routes
 * These endpoints are accessed by the Android app and web client for version checks.
 */

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../services/db.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = process.env.RELEASES_UPLOADS_DIR || path.join(__dirname, '..', 'uploads', 'releases');

// 1. Get Latest Active Release for Channel
router.get('/latest', (req, res) => {
  const { channel = 'stable' } = req.query;
  const latest = db.getLatestPublishedRelease(channel);

  if (!latest) {
    return res.status(404).json({
      error: 'No Active Release',
      message: `No published release found for channel '${channel}'.`,
    });
  }
  const expectedApplicationId = process.env.APPLICATION_ID || 'com.kunal.microsofttechfest2026';
  if (latest.applicationId !== expectedApplicationId) {
    return res.status(503).json({
      error: 'Release Identity Mismatch',
      message: 'The active release application ID does not match the backend application configuration.',
    });
  }
  if (!latest.sha256 || !latest.downloadUrl || !latest.apkFileName) {
    return res.status(503).json({
      error: 'Release Not Ready',
      message: 'The latest published release is missing a binary or integrity metadata.',
    });
  }

  res.json({
    release: latest,
  });
});

// 2. Client Version Check Endpoint
router.get('/check', (req, res) => {
  const clientVersionCode = Number(req.query.versionCode || 0);
  const channel = req.query.channel || 'stable';
  const applicationId = req.query.applicationId;
  if (!Number.isInteger(clientVersionCode) || clientVersionCode < 0) {
    return res.status(400).json({ error: 'Invalid versionCode' });
  }
  const expectedApplicationId = process.env.APPLICATION_ID || 'com.kunal.microsofttechfest2026';
  if (applicationId && applicationId !== expectedApplicationId) {
    return res.status(409).json({
      error: 'Application ID Mismatch',
      message: 'This update feed does not match the installed application identity.',
    });
  }

  const latest = db.getLatestPublishedRelease(channel);

  if (!latest) {
    return res.json({
      updateAvailable: false,
      message: 'No published releases currently available.',
    });
  }
  if (latest.applicationId !== expectedApplicationId) {
    return res.status(503).json({
      error: 'Release Identity Mismatch',
      message: 'The active release application ID does not match the backend application configuration.',
    });
  }

  const isNewer = Number(latest.versionCode) > clientVersionCode;
  const isMandatory = isNewer && (latest.isMandatory || clientVersionCode < Number(latest.minSupportedVersionCode));

  let releaseData = null;
  if (isNewer && latest) {
    if (!latest.downloadUrl || !/^[a-f0-9]{64}$/i.test(latest.sha256 || '') || !latest.apkFileName) {
      return res.status(503).json({
        error: 'Release Not Ready',
        message: 'The published release is missing a binary or integrity metadata.',
      });
    }
    if (latest.storageProvider === 'local_staging_storage') {
      const localApkPath = path.join(UPLOADS_DIR, path.basename(latest.apkFileName));
      if (!fs.existsSync(localApkPath)) {
        return res.status(503).json({
          error: 'Release Binary Missing',
          message: 'The published APK is not present in local release storage.',
        });
      }
    }
    releaseData = { ...latest };
    // Dynamically match download URL to the host the client used to reach this server
    if (latest.storageProvider === 'local_staging_storage' || latest.isMockStorage) {
      const protocol = req.protocol;
      const host = req.get('host');
      releaseData.downloadUrl = `${protocol}://${host}/api/releases/download/${latest.apkFileName}`;
    }
  }

  res.json({
    updateAvailable: isNewer,
    isMandatory,
    clientVersionCode,
    latestVersionCode: latest.versionCode,
    latestVersionName: latest.versionName,
    release: releaseData,
  });
});

// 3. Download Local Development/Staging APK
router.get('/download/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const targetFile = path.join(UPLOADS_DIR, filename);

  if (!fs.existsSync(targetFile)) {
    return res.status(404).json({
      error: 'File Not Found',
      message: `The requested APK binary '${filename}' does not exist on this server.`,
    });
  }

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', fs.statSync(targetFile).size);
  const stream = fs.createReadStream(targetFile);
  stream.pipe(res);
});

export default router;
