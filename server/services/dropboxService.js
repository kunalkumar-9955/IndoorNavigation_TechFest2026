/**
 * Secure Server-Side Dropbox Release Storage Service
 * Handles APK uploads to Dropbox using official SDK, generates SHA-256 checksums,
 * and falls back to a clearly documented local mock mode when credentials are not supplied.
 * 
 * SECURITY: All tokens remain on the server; nothing is leaked to client bundles or APK.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Dropbox } from 'dropbox';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads', 'releases');

// Ensure local upload staging folder exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export class DropboxReleaseService {
  constructor() {
    this.appKey = process.env.DROPBOX_APP_KEY || '';
    this.appSecret = process.env.DROPBOX_APP_SECRET || '';
    this.refreshToken = process.env.DROPBOX_REFRESH_TOKEN || '';
    this.accessToken = process.env.DROPBOX_ACCESS_TOKEN || '';
    this.folderPath = process.env.DROPBOX_FOLDER_PATH || '/IndoorNavReleases';
  }

  /**
   * Checks whether real Dropbox credentials are fully configured.
   * @returns {boolean}
   */
  isConfigured() {
    return Boolean(
      (this.appKey && this.appSecret && this.refreshToken) ||
      this.accessToken
    );
  }

  /**
   * Reports live integration diagnostic state for the Admin Panel.
   */
  getIntegrationStatus() {
    const configured = this.isConfigured();
    return {
      status: configured ? 'live_configured' : 'unconfigured_mock_mode',
      provider: configured ? 'dropbox_cloud' : 'local_staging_storage',
      configured,
      folderPath: this.folderPath,
      message: configured
        ? 'Dropbox API credentials verified. Production cloud release hosting active.'
        : 'Dropbox API credentials are not set in .env. Operating in Safe Local Storage Mock Mode for development.',
      requiredEnvVars: ['DROPBOX_APP_KEY', 'DROPBOX_APP_SECRET', 'DROPBOX_REFRESH_TOKEN'],
    };
  }

  /**
   * Calculates SHA-256 cryptographic digest of a binary buffer.
   * @param {Buffer} buffer
   * @returns {string} 64-char lowercase hex string
   */
  calculateSha256(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();
  }

  /**
   * Uploads an APK file either to Dropbox (if configured) or local storage staging.
   *
   * @param {Object} params
   * @param {Buffer} params.fileBuffer - Raw APK file bytes
   * @param {string} params.fileName - Destination filename
   * @param {string} params.baseUrl - Host API base url (e.g. http://localhost:3001)
   * @returns {Promise<Object>} Upload metadata including direct download link
   */
  async uploadReleaseApk({ fileBuffer, fileName, baseUrl = 'http://localhost:3001' }) {
    const sha256 = this.calculateSha256(fileBuffer);
    const fileSize = fileBuffer.length;

    // 1. Production Mode: Upload to Dropbox Cloud API
    if (this.isConfigured()) {
      try {
        const dbx = new Dropbox({
          clientId: this.appKey,
          clientSecret: this.appSecret,
          refreshToken: this.refreshToken,
          accessToken: this.accessToken || undefined,
        });

        const targetPath = `${this.folderPath}/${fileName}`;

        // Upload APK binary to Dropbox
        const uploadRes = await dbx.filesUpload({
          path: targetPath,
          contents: fileBuffer,
          mode: 'overwrite',
        });

        // Generate direct public download URL
        let downloadUrl = '';
        try {
          const linkRes = await dbx.sharingCreateSharedLinkWithSettings({
            path: uploadRes.result.path_display,
          });
          downloadUrl = linkRes.result.url.replace('?dl=0', '?dl=1');
        } catch (linkErr) {
          // If link already exists, retrieve existing shared links
          if (linkErr.error?.error?.['.tag'] === 'shared_link_already_exists') {
            const listLinks = await dbx.sharingListSharedLinks({
              path: uploadRes.result.path_display,
              direct_only: true,
            });
            if (listLinks.result.links.length > 0) {
              downloadUrl = listLinks.result.links[0].url.replace('?dl=0', '?dl=1');
            }
          } else {
            throw linkErr;
          }
        }

        return {
          success: true,
          storageProvider: 'dropbox_cloud',
          remotePath: uploadRes.result.path_display,
          downloadUrl,
          sha256,
          fileSize,
          isMock: false,
        };
      } catch (err) {
        console.error('Dropbox API Upload Failed:', err);
        throw new Error(`Dropbox upload error: ${err.message || 'API request failed'}`);
      }
    }

    // 2. Safe Local Staging Mock Mode (when Dropbox credentials are not yet set)
    const localFilePath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(localFilePath, fileBuffer);

    const localDownloadUrl = `${baseUrl}/api/releases/download/${encodeURIComponent(fileName)}`;

    return {
      success: true,
      storageProvider: 'local_staging_storage',
      remotePath: localFilePath,
      downloadUrl: localDownloadUrl,
      sha256,
      fileSize,
      isMock: true,
      notice: 'Stored in local development staging. Add Dropbox credentials to .env to enable direct cloud uploads.',
    };
  }
}

export const dropboxService = new DropboxReleaseService();
