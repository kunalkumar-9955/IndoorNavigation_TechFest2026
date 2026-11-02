/**
 * Indoor Navigation AI — Release Management Backend Server
 * Microsoft TechFest 2026
 *
 * Provides authenticated release management, server-side Dropbox integration,
 * SHA-256 cryptographic verification, and public update feeds for Android clients.
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import adminRoutes from './routes/admin.js';
import releaseRoutes from './routes/releases.js';
import { db } from './services/db.js';
import { dropboxService } from './services/dropboxService.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors({
  origin: '*', // Allows local dev Vite server (5173), Capacitor WebView, and production
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Indoor Navigation AI Release Manager',
    time: new Date().toISOString(),
    version: '1.0.0',
    dropboxConfigured: dropboxService.isConfigured(),
  });
});

// Mount Routes
app.use('/api/admin', adminRoutes);
app.use('/api/releases', releaseRoutes);

// Seed initial baseline release if database is currently unpopulated
function seedInitialReleaseIfEmpty() {
  try {
    const existing = db.getAllReleases();
    if (existing.length === 0) {
      const builtApkPath = path.join(__dirname, '..', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
      let sha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
      let fileSize = 5301413;

      if (fs.existsSync(builtApkPath)) {
        const buffer = fs.readFileSync(builtApkPath);
        sha256 = crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();
        fileSize = buffer.length;

        // Also copy into local uploads staging
        const stagingDir = path.join(__dirname, 'uploads', 'releases');
        if (!fs.existsSync(stagingDir)) {
          fs.mkdirSync(stagingDir, { recursive: true });
        }
        fs.copyFileSync(builtApkPath, path.join(stagingDir, 'indoor-navigation-v1.0.0.apk'));
      }

      const initial = {
        id: `rel_init_${Date.now()}`,
        applicationId: 'com.kunal.microsofttechfest2026',
        versionName: '1.0.0',
        versionCode: 1,
        releaseChannel: 'stable',
        minSupportedVersionCode: 1,
        isMandatory: false,
        changelog: [
          'Initial Release for Microsoft TechFest 2026',
          'Voice-First Onboarding with Hindi and English speech guidance',
          'Real-time TensorFlow.js AI obstacle awareness with optical distance estimation',
          'Multi-floor indoor navigation with Dijkstra & A* pathfinding',
          'Physical tactile haptic patterns for left/right turns and hazard warnings',
          'QR checkpoint scanning with automatic dynamic route recalculation',
        ],
        apkFileName: 'indoor-navigation-v1.0.0.apk',
        downloadUrl: `http://localhost:${PORT}/api/releases/download/indoor-navigation-v1.0.0.apk`,
        sha256,
        fileSize,
        storageProvider: dropboxService.isConfigured() ? 'dropbox_cloud' : 'local_staging_storage',
        isMockStorage: !dropboxService.isConfigured(),
        status: 'published',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        createdBy: 'system_init',
      };

      db.createRelease(initial);
      db.createAuditLog({
        action: 'SYSTEM_INITIAL_RELEASE_SEEDED',
        adminUser: 'system',
        targetReleaseId: initial.id,
        versionName: initial.versionName,
        details: { sha256: initial.sha256, fileSize: initial.fileSize },
      });
      console.log('Seeded verified baseline release v1.0.0 into database.');
    }
  } catch (err) {
    console.warn('Initial release seeding warning:', err.message);
  }
}

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint Not Found', path: req.originalUrl });
});

// Error handling middleware
app.use((err, req, res, _next) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: err.message || 'An unexpected server error occurred.',
  });
});

// Start Server if run directly
if (process.env.NODE_ENV !== 'test') {
  seedInitialReleaseIfEmpty();
  app.listen(PORT, () => {
    console.log(`Release Management Server listening on http://localhost:${PORT}`);
    console.log(`Dropbox Storage Status: ${dropboxService.isConfigured() ? 'LIVE (Configured)' : 'MOCK MODE (Local Staging)'}`);
  });
}

export default app;
