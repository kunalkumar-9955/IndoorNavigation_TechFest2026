/**
 * Database Persistence Layer for Releases & Audit Logs
 * Provides atomic file-backed JSON storage with querying, indexing, and updates.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const RELEASES_FILE = path.join(DATA_DIR, 'releases.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit_log.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJsonFile(filePath, defaultData = []) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
      return defaultData;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return defaultData;
  }
}

function writeJsonFile(filePath, data) {
  try {
    const tempPath = `${filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (err) {
    console.error(`Error writing ${filePath}:`, err);
    return false;
  }
}

export const db = {
  // --- Releases ---
  getAllReleases() {
    return readJsonFile(RELEASES_FILE, []);
  },

  getReleaseById(id) {
    const releases = this.getAllReleases();
    return releases.find((r) => r.id === id) || null;
  },

  getLatestPublishedRelease(channel = 'stable') {
    const releases = this.getAllReleases();
    const published = releases.filter(
      (r) => r.status === 'published' && (channel === 'all' || r.releaseChannel === channel)
    );
    published.sort((a, b) => Number(b.versionCode) - Number(a.versionCode));
    return published[0] || null;
  },

  createRelease(releaseRecord) {
    const releases = this.getAllReleases();
    releases.unshift(releaseRecord);
    writeJsonFile(RELEASES_FILE, releases);
    return releaseRecord;
  },

  updateRelease(id, updates) {
    const releases = this.getAllReleases();
    const idx = releases.findIndex((r) => r.id === id);
    if (idx === -1) return null;

    releases[idx] = {
      ...releases[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeJsonFile(RELEASES_FILE, releases);
    return releases[idx];
  },

  rollbackRelease(id, reason, adminUser = 'admin') {
    const target = this.getReleaseById(id);
    if (!target) return null;

    // Archive or rollback current
    const rolledBack = this.updateRelease(id, { status: 'rolled_back', rollbackReason: reason });

    // Find the next highest version to publish as current
    const remaining = this.getAllReleases().filter(
      (r) => r.id !== id && r.releaseChannel === target.releaseChannel && r.status !== 'rolled_back'
    );
    remaining.sort((a, b) => Number(b.versionCode) - Number(a.versionCode));

    let newActive = null;
    if (remaining.length > 0) {
      newActive = this.updateRelease(remaining[0].id, { status: 'published' });
    }

    this.createAuditLog({
      action: 'RELEASE_ROLLBACK',
      adminUser,
      targetReleaseId: id,
      versionName: target.versionName,
      details: { reason, newActiveVersion: newActive?.versionName || null },
    });

    return { rolledBack, activeNow: newActive };
  },

  // --- Audit Trail ---
  getAllAuditLogs() {
    return readJsonFile(AUDIT_FILE, []);
  },

  createAuditLog({ action, adminUser = 'admin', targetReleaseId = null, versionName = null, details = {}, ip = '127.0.0.1' }) {
    const logs = this.getAllAuditLogs();
    const record = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      action,
      adminUser,
      targetReleaseId,
      versionName,
      details,
      ip,
    };
    logs.unshift(record);
    writeJsonFile(AUDIT_FILE, logs);
    return record;
  },
};
